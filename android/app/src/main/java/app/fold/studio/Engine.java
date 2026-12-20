package app.fold.studio;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.function.Consumer;

// Keep the Fold2 package and method names: libfold.so resolves these JNI callbacks by name.
public final class Engine {
    static { System.loadLibrary("fold"); }
    private final ByteArrayOutputStream bytes = new ByteArrayOutputStream();
    private long last;
    // Accessed directly by libfold through JNI.
    private int budget;
    private boolean limited;
    public boolean reachedLimit() { return limited; }
    private final Consumer<String> sink;
    private final java.util.function.BooleanSupplier cancelled;

    public Engine(Consumer<String> sink, java.util.function.BooleanSupplier cancelled) {
        this.sink = sink;
        this.cancelled = cancelled;
    }

    private native byte[] run(String path, byte[] input);
    public static native void stop();
    public static native void unload();
    public String generate(String path, String prompt) {
        return generate(path, prompt, 3072);
    }
    public String generate(String path, String prompt, int maxTokens) {
        if (maxTokens <= 0 || maxTokens > 4096) throw new IllegalArgumentException("Invalid token budget");
        budget = maxTokens;
        limited = false;
        last = 0;
        bytes.reset();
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
        if (last != 0 && now - last < 80_000_000L) return;
        last = now;
        String text = new String(bytes.toByteArray(), StandardCharsets.UTF_8);
        // Stream only the new bytes. A token may end inside a UTF-8 character.
        if (text.endsWith("\uFFFD")) return;
        bytes.reset();
        sink.accept(text);
    }
}
