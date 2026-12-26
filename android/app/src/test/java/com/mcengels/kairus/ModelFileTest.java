package com.mcengels.kairus;

import static org.junit.Assert.*;
import java.io.File;
import java.io.InterruptedIOException;
import java.nio.file.Files;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class ModelFileTest {
    @Rule public TemporaryFolder files = new TemporaryFolder();

    @Test public void partialIsPrivateAndNeverAdvertisedAsInstalled() throws Exception {
        ModelFile model = new ModelFile(files.getRoot());
        File partial = new File(model.path() + ".part");
        Files.write(partial.toPath(), new byte[] {1,2,3});
        assertFalse(model.ready());
        assertEquals(3, model.bytes());
        assertThrows(InterruptedIOException.class, () -> model.install(() -> true, bytes -> fail()));
        assertEquals(3, model.bytes());
        assertFalse(new File(model.path()).exists());
        model.remove();
        model.remove();
        assertEquals(0, model.bytes());
    }

    @Test public void verificationCanBeCancelled() throws Exception {
        File file = files.newFile("sample");
        Files.write(file.toPath(), new byte[] {97,98,99});
        assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", ModelFile.sha256(file, () -> false));
        assertThrows(InterruptedIOException.class, () -> ModelFile.sha256(file, () -> true));
    }

    @Test public void clearsOnlyTheModelsOwnWeightCache() throws Exception {
        ModelFile model = new ModelFile(files.getRoot());
        File cache = files.newFolder("cache");
        File weights = new File(cache, new File(model.path()).getName() + ".xnnpack_cache_123");
        File other = new File(cache, "other.task.xnnpack_cache_123");
        assertTrue(weights.createNewFile());
        assertTrue(other.createNewFile());
        model.clearWeights(cache);
        assertFalse(weights.exists());
        assertTrue(other.exists());
    }

    @Test public void aTruncatedInstallationCannotRun() throws Exception {
        ModelFile model = new ModelFile(files.getRoot());
        File file = new File(model.path());
        Files.write(file.toPath(), new byte[] {0});
        assertFalse(model.ready());
        model.remove();
        assertFalse(file.exists());
    }
}
