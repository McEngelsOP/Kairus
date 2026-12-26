// End-to-end tests for the built mobile UI. Google and model operations stop at a mock Android bridge.
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import test, { before, after } from "node:test";
let app, browser, url;
before(async () => {
  app = await preview({ preview: { host: "127.0.0.1", port: 0, open: false } });
  url = "http://127.0.0.1:" + app.httpServer.address().port + "/";
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
});
after(async () => {
  await browser?.close();
  await app?.close();
});
async function phone(width, height, motion = false) {
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
    locale: "es-PE",
    reducedMotion: motion ? "no-preference" : "reduce",
  });
  p.setDefaultTimeout(6500);
  return p;
}
test("Inicio, categorías, movimientos, informes y puente Android", async () => {
  const p = await phone(360, 800, true);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const $ = (s) => p.locator(s),
    tap = async (s) => $(s).tap(),
    text = async (s) => $(s).textContent(),
    fill = async (s, v) => $(s).fill(v),
    wait = async (s) => $(s).waitFor({ state: "visible" }),
    submit = () => tap(".local-form [type=submit]"),
    key = (k) => tap('#keys [data-k="' + k + '"]'),
    tab = (i) => tap('.tab[data-i="' + i + '"]');
  await p.addInitScript(() => {
    window.calls = [];
    window.androidBridge = {};
    const methods = {
      Preferences: ["get", "set"],
      LocalModel: [
        "status",
        "download",
        "cancel",
        "remove",
        "ask",
        "addListener",
      ],
      AndroidActions: ["feedback", "openFile", "calendar"],
      App: ["addListener", "minimizeApp"],
      Filesystem: ["writeFile"],
      Share: ["share"],
    };
    const state = {
      ready: false,
      supported: true,
      downloading: false,
      bytes: 0,
      total: 546660344,
    };
    let done;
    window.Capacitor = {
      PluginHeaders: Object.entries(methods).map(([name, m]) => ({
        name,
        methods: m.map((name) => ({
          name,
          rtype: name === "addListener" ? "callback" : "promise",
        })),
      })),
      nativeCallback: (name, m, a, cb) => {
        if (name === "LocalModel") window.progress = cb;
        return "123";
      },
      nativePromise: async (name, m, a) => {
        if (name === "Preferences")
          return m === "get"
            ? { value: localStorage.getItem(a.key) }
            : localStorage.setItem(a.key, a.value);
        if (m === "writeFile") {
          window.calls.push([m, a.path, a.data.slice(0, 6)]);
          return { uri: "file:///data/cache/" + a.path };
        }
        window.calls.push([m, a]);
        if (name === "LocalModel") {
          if (m === "download") {
            if (state.bytes) {
              state.ready = true;
              state.bytes = state.total;
            } else {
              state.downloading = true;
              state.bytes = 10000000;
              window.progress({ ...state });
              return new Promise((r) => (done = r));
            }
          }
          if (m === "cancel") {
            state.downloading = false;
            done({ ...state });
          }
          if (m === "remove") {
            state.ready = false;
            state.bytes = 0;
          }
          if (m === "ask") return { text: "Mi respuesta de prueba" };
          return { ...state };
        }
      },
    };
  });
  await p.goto(url);
  await wait("#app:not([inert])");
  await tap("#fab");
  await tap("#pe [data-k=food]");
  for (const k of "12.5") await key(k);
  await fill("#nt", "Café del sábado");
  await $("#nt").press("Enter");
  await key("ok");
  await wait("#list [data-entry]");
  assert.match(await text("#list"), /Café/);
  await tap("#fab");
  await tap("#ai");
  await fill("[name=text]", "Gasté 18,50 en taxi");
  await submit();
  await wait("#add.sel");
  assert.equal(await text("#amt"), "18.50");
  assert.equal(await $("#pe .ct.on").getAttribute("data-k"), "trans");
  await key("ok");
  await wait("#list [data-entry]:nth-of-type(2)");
  await tap("#fab");
  await tap("#seg button:nth-of-type(2)");
  await tap("#pi [data-k=salary]");
  for (const k of "1750") await key(k);
  await key("ok");
  await wait("#list [data-entry]:nth-of-type(3)");
  await p.reload();
  await wait("#list [data-entry]:nth-of-type(3)");
  assert.match(await text("#ne"), /31,00/);
  await tab(2);
  await tap("#rbd");
  await fill("[name=amount]", "300");
  await submit();
  await p.waitForSelector("#local-sheet[inert]", { state: "attached" });
  await tab(0);
  await tap("#hide-money");
  assert.doesNotMatch(await text("#list"), /Café|18,50/);
  await tap("#hide-money");
  await tap("[data-flow=expense]");
  assert.equal(await $("#list [data-entry]").count(), 2);
  await tap("#filter-reset");
  await tap("#home-search");
  await fill("[name=search]", "cafe");
  await submit();
  await wait("#filter-reset");
  assert.equal(await $("#list [data-entry]").count(), 1);
  await tap("#list [data-entry]");
  await tap("#edit-entry");
  await fill("#nt", "Desayuno");
  await $("#nt").press("Enter");
  await key("ok");
  await wait("#list [data-entry]:nth-of-type(3)");
  await $("#list [data-entry]").filter({ hasText: "Desayuno" }).tap();
  await tap("#remove-entry");
  await tap("#confirm-entry");
  await wait("#snackbar button");
  assert.equal(await $("#list [data-entry]").count(), 2);
  await tap("#snackbar button");
  await wait("#list [data-entry]:nth-of-type(3)");
  await tap("#cal");
  await tap("#clb");
  await tab(1);
  await $("#clist [data-category]").first().tap();
  await wait("#filter-reset");
  await tap("#filter-reset");
  await tap("#aibtn");
  await fill("#ax-prompt", "¿Cuánto gasté en comida?");
  await tap("#ax-send");
  assert.match(await text("#local-chat"), /12,50/);
  await tap("#ax-clear");
  await tap("#ax-back");
  await tab(3);
  {
    await tap("#profile-google");
    await tap("#google-drive");
    await tap("#google-sheets");
    await tap("#google-calendar");
    await submit();
    await tap("#profile-model");
    await tap("[data-model=download]");
    await tap("[data-model=pause]");
    await tap("[data-model=download]");
    await tap("[data-model=chat]");
    await fill("#ax-prompt", "¿Cómo puedo ahorrar?");
    await tap("#ax-send");
    await p.waitForFunction(() =>
      document
        .querySelector("#local-chat")
        .textContent.includes("respuesta de prueba"),
    );
    await tap("#ax-model");
    await tap("[data-model=confirm]");
    await tap("[data-model=remove]");
    await wait("[data-model=download]");
    const calls = await p.evaluate(() =>
      window.calls.filter((c) => c[0] !== "feedback"),
    );
    assert.equal(calls.filter((c) => c[0] === "openFile").length, 2);
    assert.equal(calls.filter((c) => c[0] === "calendar").length, 1);
    assert.deepEqual(calls.find((c) => c[0] === "ask")[1], {
      text: "¿Cómo puedo ahorrar?",
    });
  }
  assert.deepEqual(errors, []);
  await p.close();
});
test("Transferencias, recurrencia, duplicados y restauración en pantalla compacta", async () => {
  const p = await phone(320, 640);
  const $ = (s) => p.locator(s),
    tap = (s) => $(s).tap(),
    fill = (s, v) => $(s).fill(v),
    txt = (s) => $(s).textContent(),
    submit = () => tap(".local-form [type=submit]"),
    key = (k) => tap('#keys [data-k="' + k + '"]'),
    tab = (i) => tap('.tab[data-i="' + i + '"]'),
    wait = (s) => $(s).waitFor({ state: "visible" });

  await p.goto(url);
  await wait("#app:not([inert])");
  await tap("#fab");
  await tap("#pe [data-k=food]");
  await key(9);
  await fill("#nt", "Prueba");
  await $("#nt").press("Enter");
  await tap("#seg button:nth-of-type(2)");
  await tap("#pi [data-k=salary]");
  assert.equal(await txt("#amt"), "9");
  assert.equal(await $("#nt").inputValue(), "Prueba");
  await tap("#rec");
  await $("[name=frequency]").selectOption("monthly");
  await submit();
  await key("ok");
  await wait("#list [data-entry]");
  await tap("#list [data-entry]");
  await tap("#duplicate-entry");
  await key(7);
  assert.equal(await txt("#amt"), "7");
  await key("ok");
  await wait("#list [data-entry]:nth-of-type(2)");
  assert.match(await txt("#ni"), /16,00/);

  await tap("#fab");
  await tap("#seg button:nth-of-type(3)");
  await tap("#pt button:last-child");
  await tap("#pa");
  await fill("[name=name]", "Ahorros");
  await submit();
  await wait("#add.sel");
  await key(5);
  await key("ok");
  await wait("#list [data-entry]:nth-of-type(3)");
  assert.match(await txt("#nb"), /16,00/);
  await tab(2);
  await tap("#rseg button:last-child");
  assert.match(await txt("#report-accounts"), /11,00.*5,00/);

  await tab(3);
  await tap("#profile-recurring");
  await tap("[data-action=pause]");
  await p.waitForFunction(
    () =>
      document.querySelector("[data-action=pause]").textContent === "Reanudar",
  );
  await tap("[data-action=remove]");
  await tap("#keep-rule");
  await tap("[data-action=remove]");
  await tap("#confirm-rule");
  await wait("#local-body .local-note");
  await tap("#local-back");
  await tap("#profile-backup");
  const [down] = await Promise.all([
    p.waitForEvent("download"),
    tap("#save-backup"),
  ]);
  const path = await down.path();
  await $("#restore-file").setInputFiles(path);
  await wait("#confirm-restore");
  await tap("#confirm-restore");
  await p.waitForSelector("#local-sheet[inert]", { state: "attached" });
  await p.reload();
  await wait("#list [data-entry]:nth-of-type(3)");
  assert.match(await txt("#nb"), /16,00/);
  await tap("#month-prev");
  await tap("#fab");
  await tap("#pe [data-k=food]");
  await key(4);
  await key("ok");
  await wait("#list [data-entry]");
  assert.match(await txt("#ne"), /4,00/);
  await tap("#month-next");
  await wait("#list [data-entry]:nth-of-type(3)");
  assert.match(await txt("#nb"), /16,00/);

  await p.close();
});
