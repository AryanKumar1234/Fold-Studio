package app.fold.studio;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.function.BooleanSupplier;
import java.util.function.LongConsumer;
import javax.net.ssl.HttpsURLConnection;

/** Only APK-bundled catalog entries can supply a URL, destination, size or digest. */
public final class ModelPack {
    private static final String ROOT = "https://github.com/AryanKumar1234/Fold-Studio/releases/download/";
    public final File file, part;
    public final String id;
    public final long expected;
    private final String hash, url;
    private final long chunk;
    private volatile HttpURLConnection current;

    public static Map<String,ModelPack> catalog(File dir, InputStream raw) throws IOException {
        Map<String,ModelPack> packs = new LinkedHashMap<>();
        try (BufferedReader lines = new BufferedReader(new InputStreamReader(raw, StandardCharsets.UTF_8))) {
            String line;
            while ((line=lines.readLine()) != null) {
                if (line.startsWith("#") || line.trim().isEmpty()) continue;
                String[] f = line.trim().split("\\s+");
                if (f.length != 7 || !f[0].matches("15|2|3|4") || packs.containsKey(f[0]) ||
                    !f[5].matches("[a-f0-9]{64}")) throw new IOException("Invalid model catalog");
                packs.put(f[0],new ModelPack(dir, f[0], Long.parseLong(f[1]), f[5],
                        ROOT+f[2]+"/"+f[3], Long.parseLong(f[4])));
            }
        }
        return packs;
    }

    ModelPack(File dir, String id, long length, String digest, String url, long chunk) {
        if (length <= 0 || chunk <= 0 || chunk > length) throw new IllegalArgumentException("Invalid length");
        this.id = id;
        this.expected = length;
        this.hash = digest;
        this.url = url;
        this.chunk = chunk;
        // Preserve v1.4.0 installations and partial downloads byte for byte.
        file = new File(dir,"conversation"+id+".gguf");
        part = new File(dir,file.getName()+".part");
    }

    public boolean installed() { return file.isFile() && file.length() == expected; }
    public long downloaded() { return installed() ? expected : part.length(); }
    public void disconnect() {
        HttpURLConnection c = current;
        if (c != null) c.disconnect();
    }

    public void remove() throws IOException {
        for (File f : new File[]{part,file}) {
            if (f.exists() && !f.delete()) throw new IOException("Could not remove model");
        }
    }

    private HttpsURLConnection open(long index, long offset) throws IOException {
        URL next = new URL(url + (chunk == expected ? "" : String.format(Locale.ROOT,".part%02d",index)));
        for (int i=0; i<6; i++) {
            String host = next.getHost().toLowerCase(Locale.ROOT);
            if (!"https".equals(next.getProtocol()) ||
                !(host.equals("github.com") || host.endsWith(".githubusercontent.com"))) {
                throw new IOException("Unexpected model download location");
            }
            HttpsURLConnection c = (HttpsURLConnection)next.openConnection();
            current = c;
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(20000);
            c.setReadTimeout(45000);
            c.setRequestProperty("Accept-Encoding","identity");
            c.setRequestProperty("User-Agent","Fold-Studio-Android/1.5");
            if (offset > 0) c.setRequestProperty("Range","bytes="+offset+"-");
            int code = c.getResponseCode();
            if (code == 200 || code == 206) return c;
            String location = c.getHeaderField("Location");
            c.disconnect();
            if (code < 300 || code >= 400 || location == null) throw new IOException("GitHub returned HTTP "+code+". Retry the download.");
            next = new URL(next,location);
        }
        throw new IOException("Too many redirects");
    }

    public void install(BooleanSupplier cancelled, LongConsumer update) throws Exception {
        if (installed()) return;
        if (part.length() > expected) remove();
        long needed = expected - part.length() + 32L * 1024 * 1024;
        if (file.getParentFile().getUsableSpace() < needed)
            throw new IOException(String.format(Locale.ROOT,"Free up at least %.2f GB in total and retry.",Math.ceil(needed/1e7)/100));
        while (part.length() < expected) {
            if (cancelled.getAsBoolean()) throw new InterruptedIOException("Paused");
            long start = part.length(), index = start/chunk, offset = start%chunk;
            long length = Math.min(chunk,expected-index*chunk);
            try {
                HttpsURLConnection c = open(index,offset);
                boolean partial = c.getResponseCode() == 206;
                if (partial && !("bytes "+offset+"-"+(length-1)+"/"+length).equals(c.getHeaderField("Content-Range")))
                    throw new IOException("Unexpected download range. Please retry.");
                // A server ignoring Range restarts just this segment.
                try (InputStream in = c.getInputStream()) {
                    copy(in, partial ? start : index*chunk, index*chunk+length, cancelled,update);
                }
            } finally {
                disconnect();
                current = null;
            }
        }
        if (cancelled.getAsBoolean()) throw new InterruptedIOException("Paused");
        update.accept(expected);
        verify(cancelled);
    }

    void copy(InputStream input, long from, long end, BooleanSupplier cancelled, LongConsumer update) throws IOException {
        if (from > part.length() || end > expected || end <= from) throw new IOException("Invalid segment");
        long n = from;
        try (RandomAccessFile out = new RandomAccessFile(part,"rw")) {
            if (cancelled.getAsBoolean()) throw new InterruptedIOException("Paused");
            out.setLength(from);
            out.seek(from);
            byte[] b = new byte[256*1024];
            int size;
            while (!cancelled.getAsBoolean() && (size=input.read(b)) != -1) {
                n += size;
                if (n > end) throw new IOException("Unexpected download size");
                out.write(b,0,size);
                update.accept(n);
            }
            out.getFD().sync();
        }
        if (cancelled.getAsBoolean()) throw new InterruptedIOException("Paused");
        if (n != end) throw new IOException("Download interrupted. Resume to continue.");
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
        if (cancelled.getAsBoolean()) throw new InterruptedIOException("Paused");
        if (!part.renameTo(file)) throw new IOException("Could not complete installation.");
    }
}
