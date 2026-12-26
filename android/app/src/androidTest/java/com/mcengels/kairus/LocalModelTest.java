package com.mcengels.kairus;

import android.content.Context;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.google.mediapipe.tasks.genai.llminference.LlmInference;
import com.google.mediapipe.tasks.genai.llminference.LlmInferenceSession;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;
import static org.junit.Assume.assumeTrue;

/** Optional offline smoke test. Download the model in the app first. */
@RunWith(AndroidJUnit4.class)
public class LocalModelTest {
    @Test public void installedModelRespondsOffline() throws Exception {
        Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();
        ModelFile model = new ModelFile(app.getNoBackupFilesDir());
        assumeTrue("Instala el modelo opcional en el dispositivo de prueba", model.ready());
        var config = LlmInference.LlmInferenceOptions.builder()
            .setModelPath(model.path()).setPreferredBackend(LlmInference.Backend.CPU)
            .setMaxTokens(128).build();
        var options = LlmInferenceSession.LlmInferenceSessionOptions.builder()
            .setTopK(10).setTemperature(.35f).build();
        try (LlmInference engine = LlmInference.createFromOptions(app, config);
             LlmInferenceSession session = LlmInferenceSession.createFromOptions(engine, options)) {
            String prompt = "Responde únicamente con la palabra Hola.";
            assertTrue(session.sizeInTokens(prompt) > 0);
            session.addQueryChunk(prompt);
            assertFalse(session.generateResponseAsync().get().trim().isEmpty());
        }
    }
}
