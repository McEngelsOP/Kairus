package com.mcengels.kairus;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InterruptedIOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.function.BooleanSupplier;
import java.util.function.LongConsumer;

/** Immutable, public model. No ledger data or user text is part of the request. */
final class ModelFile {
    static final long SIZE = 546660344L;
    static final String HASH = "e608953f169aeb1bd7b9155fec2559825e08453fc209b84eda3a781ed0452fd2";
    static final String SOURCE = "https://huggingface.co/litert-community/Qwen2.5-0.5B-Instruct/resolve/"
        + "49bfd323c25c9dae2118906e1f3ffd16e0729b13/Qwen2.5-0.5B-Instruct_multi-prefill-seq_q8_ekv1280.task";
    private final File installed, partial;
    private volatile HttpURLConnection current;

    ModelFile(File directory) {
        installed = new File(directory, "qwen-2.5-0.5b-q8-" + HASH.substring(0, 8) + ".task");
        partial = new File(directory, installed.getName() + ".part");
    }

    String path() { return installed.getAbsolutePath(); }
    boolean ready() { return installed.isFile() && installed.length() == SIZE; }
    long bytes() { return ready() ? SIZE : partial.length(); }
    void interrupt() {
        HttpURLConnection connection = current;
        if (connection != null) connection.disconnect();
    }

    private static void discard(File file) throws IOException {
        if (file.exists() && !file.delete()) throw new IOException("No se pudo liberar el espacio.");
    }

    void remove() throws IOException {
        discard(partial);
        discard(installed);
    }

    // MediaPipe puts packed CPU weights alongside the application's other caches.
    void clearWeights(File cache) throws IOException {
        String prefix = installed.getName() + ".xnnpack_cache_";
        File[] files = cache.listFiles((dir, name) -> name.startsWith(prefix));
        if (files != null) for (File file : files) if (file.isFile()) discard(file);
    }

    private static void check(BooleanSupplier stopped) throws InterruptedIOException {
        if (stopped.getAsBoolean() || Thread.currentThread().isInterrupted()) throw new InterruptedIOException();
    }

    void install(BooleanSupplier stopped, LongConsumer progress) throws IOException {
        if (ready()) return;
        if (partial.length() > SIZE) discard(partial);
        long offset = partial.length();
        if (offset < SIZE) {
            check(stopped);
            HttpURLConnection connection = (HttpURLConnection) new URL(SOURCE).openConnection();
            current = connection;
            try {
                connection.setConnectTimeout(20000);
                connection.setReadTimeout(30000);
                connection.setRequestProperty("Accept-Encoding", "identity");
                connection.setUseCaches(false);
                if (offset > 0) connection.setRequestProperty("Range", "bytes=" + offset + "-");
                int status = connection.getResponseCode();
                if (status == HttpURLConnection.HTTP_OK) {
                    offset = 0;
                } else if (status != HttpURLConnection.HTTP_PARTIAL ||
                    !("bytes " + offset + "-" + (SIZE - 1) + "/" + SIZE).equals(connection.getHeaderField("Content-Range"))) {
                    throw new IOException("El servidor no pudo entregar el modelo.");
                }
                long expected = connection.getContentLengthLong();
                if (expected >= 0 && expected != SIZE - offset) throw new IOException("Tamaño de modelo inesperado.");
                if (partial.getParentFile().getUsableSpace() + partial.length() < 1_200_000_000L)
                    throw new IOException("Deja 1,2 GB libres para el modelo y su caché.");
                check(stopped);
                try (BufferedInputStream input = new BufferedInputStream(connection.getInputStream());
                     FileOutputStream output = new FileOutputStream(partial, offset != 0)) {
                    byte[] buffer = new byte[128 * 1024];
                    int n;
                    while ((n = input.read(buffer)) != -1) {
                        check(stopped);
                        offset += n;
                        if (offset > SIZE) throw new IOException("Se recibió un archivo inesperado.");
                        output.write(buffer, 0, n);
                        progress.accept(offset);
                    }
                    output.getFD().sync();
                }
            } finally {
                current = null;
                connection.disconnect();
            }
        }
        if (partial.length() != SIZE) throw new IOException("Descarga incompleta. Puedes reanudarla.");
        progress.accept(SIZE);
        if (!HASH.equals(sha256(partial, stopped))) {
            discard(partial);
            throw new IOException("La verificación falló. Vuelve a descargar el modelo.");
        }
        check(stopped);
        if (!partial.renameTo(installed)) throw new IOException("No se pudo instalar el modelo.");
    }

    static String sha256(File file, BooleanSupplier stopped) throws IOException {
        try (FileInputStream input = new FileInputStream(file)) {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] buffer = new byte[256 * 1024];
            int n;
            while ((n = input.read(buffer)) != -1) {
                check(stopped);
                digest.update(buffer, 0, n);
            }
            StringBuilder hex = new StringBuilder(64);
            for (byte b : digest.digest()) hex.append(String.format("%02x", b & 255));
            return hex.toString();
        } catch (NoSuchAlgorithmException impossible) {
            throw new AssertionError(impossible);
        }
    }
}
