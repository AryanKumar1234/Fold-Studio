package app.fold.studio;

import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

public final class InferenceTest {
    public static void main(String[] args) {
        String id = args[1], file = args[0]+"/conversation"+id+".gguf";
        AtomicReference<String> partial = new AtomicReference<>("");
        AtomicBoolean stop = new AtomicBoolean(false);
        Engine engine = new Engine(partial::set, stop::get);
        try {
            long start = System.nanoTime();
            String answer = engine.generate(file,FoldPrompt.format(id,"What is 17 plus 25? Reply with just the number."));
            if (!answer.contains("42") || engine.reachedLimit()) throw new AssertionError(answer);
            long ready = System.nanoTime();
            String again = engine.generate(file,FoldPrompt.format(id,"What is 17 plus 25? Reply with just the number."));
            if (!answer.equals(again)) throw new AssertionError(again);
            System.out.printf("Fold %s, same prompt cold %d ms, warm %d ms%n",id,(ready-start)/1000000,(System.nanoTime()-ready)/1000000);
            String request = "Give HTML code for a very small page with the heading Fold. Include doctype, html, body and closing tags. Use a fenced html code block.";
            if (!FoldPrompt.code(request)) throw new AssertionError();
            String prompt = FoldPrompt.format(id,request);
            engine.generate(file,prompt,1);
            if (!engine.reachedLimit()) throw new AssertionError("Token limit not reported");
            stop.set(true);
            try {
                engine.generate(file,prompt,4096);
                throw new AssertionError("Stop ignored");
            } catch (IllegalStateException expected) {
                if (!expected.getMessage().contains("stopped")) throw expected;
            }
            stop.set(false);
            partial.set("");
            String reply = engine.generate(file,prompt,4096);
            System.out.println(reply.substring(0,Math.min(1200,reply.length())));
            String code = reply.toLowerCase(Locale.ROOT);
            if (partial.get().isEmpty() || engine.reachedLimit() || !code.contains("<html") ||
                !code.contains("</body>") || !code.contains("</html>") || !code.contains("fold"))
                throw new AssertionError("Incomplete HTML");
            System.out.println("Complete HTML, streaming, stop, token limit and retry passed");
        } finally {
            Engine.unload();
        }
    }
}
