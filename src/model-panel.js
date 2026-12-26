import { isAndroid, localModel } from "./device.js";
import { escapeHTML as safe } from "./escape.js";

const $ = (selector) => document.querySelector(selector);
const mb = (bytes) => Math.round(bytes / 1e6) + " MB";

// Native storage is deliberately separate from backups and from the ledger.
export function createModelPanel({ panel, toast, closePanel }) {
  let state;
  let error = "";
  let confirming = false;

  const isOpen = () => $("#model-controls") && !$("#local-sheet").inert;

  function update(next) {
    state = next;
    const { ready, supported, bytes, total, downloading } = next;
    const percent = Math.min(100, Math.floor((bytes / total) * 100));
    const label = ready
      ? "Qwen 2.5 · En el dispositivo"
      : downloading
        ? bytes === total
          ? "Verificando modelo…"
          : "Descargando · " + percent + "%"
        : bytes
          ? "Reanudar descarga · " + percent + "%"
          : supported
            ? "Descargar modelo local"
            : "Consultas sin conexión";
    $("#ax-model span").textContent = label;
    $("#ax-model").classList.toggle("installed", ready);
    if (!isOpen()) return;
    const content = $("#model-controls");
    if (!supported && !bytes) {
      content.innerHTML =
        '<p class="local-note">Este modelo necesita Android 8 o posterior, un sistema de 64 bits y al menos 3 GB de RAM. Las consultas de gastos y presupuesto funcionan sin descargarlo.</p>';
      return;
    }
    const status = ready
      ? "Instalado"
      : downloading
        ? label
        : bytes
          ? "Descarga en pausa"
          : "Listo para descargar";
    $("#model-status").textContent = status;
    $("#model-size").textContent = bytes
      ? mb(bytes) + " de " + mb(total)
      : mb(total);
    $("#model-progress").value = bytes / total;
    $("#model-progress").hidden = !bytes && !downloading;
    const controls = confirming
      ? "confirm"
      : downloading
        ? "pause"
        : ready
          ? "installed"
          : bytes
            ? "resume"
            : "start";
    // Leave the active button in place during progress updates.
    if (content.dataset.mode === controls && !error) return;
    content.dataset.mode = controls;
    const button = (id, label, secondary = false) =>
      '<button class="' +
      (secondary ? "file-secondary" : "nmb") +
      '" data-model="' +
      id +
      '">' +
      label +
      "</button>";
    if (confirming) {
      content.innerHTML =
        "<p>Se eliminará el modelo y se conservarán tus movimientos.</p>" +
        button("remove", "Confirmar eliminación") +
        button("keep", "Cancelar", true);
    } else if (downloading) {
      content.innerHTML = button("pause", "Pausar descarga", true);
    } else if (ready) {
      content.innerHTML =
        button("chat", "Abrir asistente") +
        button("confirm", "Eliminar modelo", true);
    } else {
      content.innerHTML =
        (error
          ? '<p class="model-error" role="alert">' + safe(error) + "</p>"
          : "") +
        button(
          "download",
          bytes ? "Reanudar descarga" : "Descargar · " + mb(total),
        ) +
        (bytes ? button("confirm", "Descartar descarga", true) : "");
    }
  }

  async function sync() {
    if (!isAndroid) return;
    try {
      update(await localModel.status());
    } catch {
      if (isOpen())
        $("#model-controls").textContent =
          "No se pudo consultar el modelo. Vuelve a abrir esta pantalla.";
    }
  }

  if (isAndroid) {
    localModel.addListener("progress", update).catch(() => {});
    sync();
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) sync();
    });
  }

  function open() {
    confirming = false;
    panel(
      "Modelo local",
      `
      <section class="model-details">
        <div class="model-heading">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3"/><rect x="9" y="9" width="6" height="6" rx="1"/></svg>
          <div><h2>Qwen 2.5</h2><p>0.5B Instruct · 8 bits</p></div>
        </div>
        <p>Haz preguntas sobre ahorro y finanzas sin conexión. Kairus calcula tus saldos por separado y el modelo solo lee la pregunta que escribes.</p>
        <div class="model-info"><strong id="model-status" role="status">Consultando…</strong><span id="model-size"></span></div>
        <progress id="model-progress" max="1" value="0" aria-label="Descarga del modelo" hidden></progress>
        <div id="model-controls"></div>
        <p class="local-note">Descarga opcional desde Hugging Face. Usa Wi-Fi y deja 1,2 GB libres para el archivo y la caché de ejecución. Si Android cierra la app, puedes reanudar la descarga aquí.</p>
        <p class="local-note">La primera respuesta puede tardar. El modelo puede equivocarse. Revisa sus sugerencias antes de tomar decisiones.</p>
      </section>`,
    );
    if (state) update(state);
    sync();
    $("#model-controls").onclick = async (event) => {
      const button = event.target.closest("[data-model]");
      if (!button || button.disabled) return;
      const operation = button.dataset.model;
      button.disabled = true;
      try {
        error = "";
        if (operation === "download") {
          update({ ...state, downloading: true });
          const result = await localModel.download();
          update(result);
          toast(result.ready ? "Modelo listo para usar" : "Descarga en pausa");
        } else if (operation === "pause") {
          button.textContent = "Pausando…";
          await localModel.cancel();
        } else if (operation === "chat") {
          closePanel();
          if ($("#ax").inert) $("#aibtn").click();
          $("#ax-prompt").focus();
        } else if (operation === "remove") {
          confirming = false;
          update(await localModel.remove());
          toast("Modelo eliminado");
        } else {
          confirming = operation === "confirm";
          update(state);
        }
      } catch (e) {
        error = e.message;
        confirming = false;
        await sync();
        toast(error);
      } finally {
        if (operation !== "pause") button.disabled = false;
      }
    };
  }
  return { open, ready: () => !!state?.ready && !!state.supported };
}
