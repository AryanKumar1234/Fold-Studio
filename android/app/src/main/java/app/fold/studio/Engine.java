package app.fold.studio;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.function.Consumer;

// Keep the Fold2 package and method names: libfold.so resolves these JNI callbacks by name.
public final class Engine {
    static { System.loadLibrary("fold"); }
    private final ByteArrayOutputStream bytes = new ByteArrayOutputStream();
    private long last;
    private final Consumer<String> sink;
    private final java.util.function.BooleanSupplier cancelled;

    public Engine(Consumer<String> sink, java.util.function.BooleanSupplier cancelled) {
        this.sink = sink;
        this.cancelled = cancelled;
    }

    private native byte[] run(String path, byte[] input);
    public static native void stop();
    public String generate(String path, String prompt) {
        return new String(run(path, prompt.getBytes(StandardCharsets.UTF_8)), StandardCharsets.UTF_8).trim();
    }

    @SuppressWarnings("unused")
    private void progress(int n) {
        if (cancelled.getAsBoolean()) stop();
    }

    @SuppressWarnings("unused")
    private void chunk(byte[] part) {
        if (cancelled.getAsBoolean()) { stop(); return; }
        bytes.write(part, 0, part.length);
        long now = System.nanoTime();
        if (now - last < 80_000_000L) return;
        last = now;
        String text = new String(bytes.toByteArray(), StandardCharsets.UTF_8);
        if (!text.endsWith("\uFFFD")) sink.accept(text);
    }
}
