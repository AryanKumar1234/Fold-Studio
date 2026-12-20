package app.fold.studio;

import java.util.regex.Pattern;

/** Shared by the app and the native generation tests. */
public final class FoldPrompt {
    private FoldPrompt() {}
    private static final Pattern PROGRAMMING = Pattern.compile(
        "(?i)\\b(code|html|css|javascript|typescript|python|java|kotlin|sql|program|function|script|webpage|website)\\b");
    public static boolean code(String message) {
        return PROGRAMMING.matcher(message).find();
    }
    public static String format(String id, String... turns) {
        if (turns.length < 1 || turns.length > 13 || turns.length % 2 == 0)
            throw new IllegalArgumentException("Expected alternating messages ending with the user.");
        StringBuilder prompt = new StringBuilder("<|im_start|>system\nYou are Fold, an offline assistant. Give direct, helpful answers. Never guess current facts or claim to have searched online. If live information is needed, explain that you are offline and ask the user to connect to the internet.");
        if (code(turns[turns.length-1])) {
            prompt.append(" For code requests, give complete runnable code first in a single fenced block with the language. Keep it concise. Avoid placeholders.");
        }
        prompt.append("<|im_end|>\n");
        for (int i = 0; i < turns.length; i++) {
            prompt.append(i%2 == 0 ? "<|im_start|>user\n" : "<|im_start|>assistant\n");
            prompt.append(turns[i].replace("<|", "< |")).append("<|im_end|>\n");
        }
        prompt.append("<|im_start|>assistant\n");
        // Hybrid models need the non-thinking template for direct answers.
        if ("2".equals(id) || "4".equals(id)) prompt.append("<think>\n\n</think>\n\n");
        return prompt.toString();
    }
}
