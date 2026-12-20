package app.fold.studio;

import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.function.BooleanSupplier;
import java.util.function.LongConsumer;
import javax.net.ssl.HttpsURLConnection;

/** One fixed HTTPS release asset. A partial file is never passed to the native parser. */
public final class ModelPack {
    public static final long LENGTH = 1117320736L;
    public static final String SHA256 = "6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e";
    public static final String URL_STRING = "https://github.com/AryanKumar1234/Fold-Studio/releases/download/qwen-chat-1.5b-q4km/qwen2.5-1.5b-instruct-q4_k_m.gguf";
    public final File file, part;
    private final long expected;
    private final String hash;
    private volatile HttpURLConnection current;

    public ModelPack(File dir) { this(dir,LENGTH,SHA256); }
    ModelPack(File dir, long length, String digest) {
        expected = length;
        hash = digest;
        file = new File(dir,"conversation15.gguf");
        part = new File(dir,"conversation15.gguf.part");
    }
    public boolean installed() { return file.isFile() && file.length() == expected; }
    public long downloaded() { return installed() ? expected : part.length(); }
    public void disconnect() {
        HttpURLConnection connection = current;
        if (connection != null) connection.disconnect();
    }
    public void remove() throws IOException {
        for (File f : new File[]{part,file}) {
            if (f.exists() && !f.delete()) throw new IOException("Could not remove model");
        }
    }

    private HttpsURLConnection open(long offset) throws IOException {
        URL url = new URL(URL_STRING);
        for (int i = 0; i < 6; i++) {
            String host = url.getHost().toLowerCase(Locale.ROOT);
            if (!url.getProtocol().equals("https") ||
                !(host.equals("github.com") || host.endsWith(".githubusercontent.com"))) {
                throw new IOException("Unexpected model download location");
            }
            HttpsURLConnection c = (HttpsURLConnection) url.openConnection();
            current = c;
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setRequestProperty("Accept-Encoding","identity");
            c.setRequestProperty("User-Agent","Fold-Studio-Android/1.3");
            if (offset > 0) c.setRequestProperty("Range","bytes=" + offset + "-");
            int code = c.getResponseCode();
            if (code == 200 || code == 206) return c;
            String location = c.getHeaderField("Location");
            c.disconnect();
            if (code < 300 || code >= 400 || location == null) throw new IOException("GitHub returned HTTP " + code + ". Try again.");
            url = new URL(url, location);
        }
        throw new IOException("Too many download redirects");
    }

    public void install(BooleanSupplier cancelled, LongConsumer update) throws Exception {
        if (installed()) return;
        if (part.length() > expected) remove();
        if (file.getParentFile().getUsableSpace() < expected - part.length() + 32L * 1024 * 1024) {
            throw new IOException("Free up space for the 1.12 GB model and retry.");
        }
        try {
            if (part.length() < expected) {
                HttpsURLConnection c = open(part.length());
                boolean resumable = c.getResponseCode() == 206;
                if (resumable && !("bytes "+part.length()+"-"+(expected-1)+"/"+expected).equals(c.getHeaderField("Content-Range"))) {
                    throw new IOException("Unexpected download range. Please retry.");
                }
                try (InputStream in = c.getInputStream()) {
                    copy(in,resumable,cancelled,update);
                }
            }
            update.accept(expected);
            verify(cancelled);
        } finally {
            disconnect();
            current = null;
        }
    }

    void copy(InputStream input, boolean resume, BooleanSupplier cancelled, LongConsumer update) throws IOException {
        long n = resume ? part.length() : 0;
        try (FileOutputStream out = new FileOutputStream(part,resume)) {
            byte[] b = new byte[128*1024];
            int size;
            while (!cancelled.getAsBoolean() && (size = input.read(b)) != -1) {
                n += size;
                if (n > expected) throw new IOException("Unexpected download size");
                out.write(b,0,size);
                update.accept(n);
            }
            out.getFD().sync();
        }
        if (cancelled.getAsBoolean()) throw new InterruptedIOException("Paused");
        if (n != expected) throw new IOException("Download interrupted. Resume to continue.");
    }
    void verify(BooleanSupplier cancelled) throws Exception {
        MessageDigest sha = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(part)) {
            byte[] b = new byte[256*1024];
            int n;
            while ((n = in.read(b)) != -1) {
                if (cancelled.getAsBoolean()) throw new InterruptedIOException("Paused");
                sha.update(b,0,n);
            }
        }
        StringBuilder actual = new StringBuilder();
        for (byte b : sha.digest()) actual.append(String.format(Locale.ROOT,"%02x",b & 255));
        if (part.length() != expected || !hash.equals(actual.toString())) {
            if (!part.delete()) throw new IOException("Delete the incomplete model and retry.");
            throw new IOException("Model verification failed. Download again.");
        }
        if (!part.renameTo(file)) throw new IOException("Could not complete installation.");
    }
}
