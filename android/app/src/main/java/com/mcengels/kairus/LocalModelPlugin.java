package com.mcengels.kairus;

import android.app.ActivityManager;
import android.os.Build;
import android.os.Process;
import android.os.SystemClock;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mediapipe.tasks.genai.llminference.LlmInference;
import com.google.mediapipe.tasks.genai.llminference.LlmInferenceSession;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "LocalModel")
public class LocalModelPlugin extends Plugin {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean();
    private volatile boolean downloading, stopped, destroyed;
    private volatile LlmInferenceSession generating;
    private ModelFile model;
    private boolean supported;
    private long lastEvent;

    @Override
    public void load() {
        model = new ModelFile(getContext().getNoBackupFilesDir());
        ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
        getContext().getSystemService(ActivityManager.class).getMemoryInfo(info);
        supported = Build.VERSION.SDK_INT >= 26 && Process.is64Bit() && info.totalMem >= 2_700_000_000L;
    }

    private JSObject state() {
        JSObject data = new JSObject();
        data.put("supported", supported);
        data.put("ready", model.ready());
        data.put("bytes", model.bytes());
        data.put("total", ModelFile.SIZE);
        data.put("downloading", downloading);
        return data;
    }

    @PluginMethod
    public void status(PluginCall call) { call.resolve(state()); }

    @PluginMethod
    public void download(PluginCall call) {
        if (!supported) { call.reject("Se requiere Android de 64 bits y al menos 3 GB de RAM."); return; }
        if (!busy.compareAndSet(false, true)) { call.reject("El modelo está en uso."); return; }
        stopped = false;
        downloading = true;
        worker.execute(() -> {
            String error = null;
            try {
                model.install(() -> stopped, bytes -> {
                    long now = SystemClock.elapsedRealtime();
                    if (now - lastEvent < 300 && bytes != ModelFile.SIZE) return;
                    lastEvent = now;
                    if (!destroyed) notifyListeners("progress", state());
                });
            } catch (IOException | RuntimeException e) {
                if (!stopped) {
                    String message = e.getMessage();
                    error = message != null && (message.startsWith("Libera ") || message.startsWith("La verificación"))
                        ? message : "No se completó la descarga. Revisa la conexión y el espacio disponible.";
                }
            } finally {
                downloading = false;
                busy.set(false);
            }
            if (destroyed) return;
            if (error == null) call.resolve(state());
            else call.reject(error);
        });
    }

    private void stop() {
        stopped = true;
        if (downloading) model.interrupt();
        LlmInferenceSession active = generating;
        if (active != null) {
            try { active.cancelGenerateResponseAsync(); } catch (RuntimeException ignored) {}
        }
    }

    @PluginMethod
    public void cancel(PluginCall call) { stop(); call.resolve(); }

    @PluginMethod
    public void remove(PluginCall call) {
        if (!busy.compareAndSet(false, true)) { call.reject("Espera a que termine la operación."); return; }
        try {
            model.clearWeights(getContext().getCacheDir());
            model.remove();
            call.resolve(state());
        } catch (IOException e) {
            call.reject("No se pudo borrar el modelo.");
        } finally {
            busy.set(false);
        }
    }

    // A fresh session keeps questions independent and releases native memory after each reply.
    @PluginMethod
    public void ask(PluginCall call) {
        String text = call.getString("text", "").trim();
        if (text.isEmpty() || text.length() > 700) { call.reject("Acorta la consulta a 700 caracteres."); return; }
        if (!supported || !model.ready()) { call.reject("Descarga el modelo para usar esta función."); return; }
        if (!busy.compareAndSet(false, true)) { call.reject("El modelo está en uso."); return; }
        stopped = false;
        worker.execute(() -> {
            try {
                var engineOptions = LlmInference.LlmInferenceOptions.builder()
                    .setModelPath(model.path()).setPreferredBackend(LlmInference.Backend.CPU)
                    .setMaxTokens(512).build();
                var sessionOptions = LlmInferenceSession.LlmInferenceSessionOptions.builder()
                    .setTopK(10).setTemperature(0.35f).build();
                try (LlmInference engine = LlmInference.createFromOptions(getContext().getApplicationContext(), engineOptions);
                     LlmInferenceSession session = LlmInferenceSession.createFromOptions(engine, sessionOptions)) {
                    String prompt = "Eres el asistente de Kairus. Responde en español en hasta cuatro frases. "
                        + "Da orientación general sobre finanzas personales. No tienes acceso a los movimientos "
                        + "ni puedes modificar datos. No inventes cifras ni acciones. Pregunta: " + text;
                    if (stopped) { call.reject("Consulta cancelada."); return; }
                    if (session.sizeInTokens(prompt) > 350) { call.reject("Acorta la pregunta para el modelo local."); return; }
                    session.addQueryChunk(prompt);
                    generating = session;
                    String answer = session.generateResponseAsync().get().trim();
                    generating = null;
                    if (stopped) { call.reject("Consulta cancelada."); return; }
                    if (answer.isEmpty()) { call.reject("El modelo no generó una respuesta."); return; }
                    JSObject result = new JSObject();
                    result.put("text", answer);
                    call.resolve(result);
                } finally {
                    generating = null;
                }
            } catch (Exception | LinkageError | OutOfMemoryError error) {
                if (!destroyed) call.reject(stopped ? "Consulta cancelada." :
                    "No se pudo ejecutar el modelo. Libera memoria o usa las consultas de Kairus.");
            } finally {
                busy.set(false);
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        destroyed = true;
        stop();
        worker.shutdownNow();
    }
}
