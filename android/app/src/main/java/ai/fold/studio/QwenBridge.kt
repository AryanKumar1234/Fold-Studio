package ai.fold.studio

import android.content.res.AssetManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.webkit.WebView
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import app.fold.studio.Engine
import app.fold.studio.ModelPack
import org.json.JSONObject
import java.io.File
import java.util.concurrent.Executors

/** A single native job at a time. The page can select only IDs in the signed catalog. */
class QwenBridge(dir: File, assets: AssetManager) {
    private val packs = ModelPack.catalog(dir, assets.open("qwen.tsv"))
    private val ui = Handler(Looper.getMainLooper())
    private var client: JavaScriptReplyProxy? = null
    private var phase = "idle"
    private var failure = ""
    private var response = ""
    private var active: ModelPack? = null
    @Volatile private var cancelled = false
    @Volatile private var closed = false

    companion object {
        private val worker = Executors.newSingleThreadExecutor()
    }

    fun attach(view: WebView) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        if (Build.VERSION.SDK_INT < 28 || !Build.SUPPORTED_64_BIT_ABIS.contains("arm64-v8a")) return
        WebViewCompat.addWebMessageListener(view, "FoldQwen",
            setOf("https://appassets.androidplatform.net")) { _, message, _, isMainFrame, reply ->
            if (!isMainFrame || closed) return@addWebMessageListener
            val raw = runCatching { message.data }.getOrNull() ?: return@addWebMessageListener
            if (raw.length > 32000) return@addWebMessageListener
            val request = runCatching { JSONObject(raw) }.getOrNull() ?: return@addWebMessageListener
            client = reply
            val op = request.optString("op")
            if (op == "status") { send(); return@addWebMessageListener }
            val pack = packs[request.optString("id")] ?: return@addWebMessageListener
            if (op == "stop") {
                if (active === pack) cancel()
                return@addWebMessageListener
            }
            if (phase != "idle") { send(); return@addWebMessageListener }
            active = pack
            when (op) {
                "install" -> runJob("download") {
                    var last = 0L
                    pack.install({ cancelled || closed }) { bytes ->
                        val now = SystemClock.elapsedRealtime()
                        if (now - last > 250 || bytes == pack.expected) {
                            last = now
                            ui.post {
                                if (closed || phase != "download" || active !== pack) return@post
                                if (bytes == pack.expected) phase = "verify"
                                send()
                            }
                        }
                    }
                }
                "remove" -> runJob("remove") { pack.remove() }
                "chat" -> {
                    val turns = request.optJSONArray("turns") ?: return@addWebMessageListener
                    if (turns.length() !in 1..13 || turns.length() % 2 != 1 || !pack.installed()) {
                        failure = "Install this model before sending a message."
                        send("failed")
                        return@addWebMessageListener
                    }
                    val prompt = buildString {
                        append("<|im_start|>system\nYou are Fold, an offline assistant powered by Qwen. Give direct, helpful answers. For code, use plain text without Markdown fences.<|im_end|>\n")
                        for (i in 0 until turns.length()) {
                            append(if (i % 2 == 0) "<|im_start|>user\n" else "<|im_start|>assistant\n")
                            append(turns.optString(i).replace("<|", "< |"))
                            append("<|im_end|>\n")
                        }
                        append("<|im_start|>assistant\n")
                        // Qwen3.5's non-thinking template for responsive on-device text generation.
                        if (pack.id == "2" || pack.id == "4") append("<think>\n\n</think>\n\n")
                    }
                    runJob("generating") {
                        val engine = Engine({ partial ->
                            ui.post { if (!closed && !cancelled) { response = partial; send("stream") } }
                        }, { cancelled || closed })
                        if (!cancelled && !closed) {
                            val text = engine.generate(pack.file.absolutePath, prompt)
                            if (text.isBlank()) throw IllegalStateException("Qwen returned no text. Try a shorter prompt.")
                            ui.post { response = text }
                        }
                    }
                }
            }
        }
    }

    private fun send(event: String = "state") {
        if (closed) return
        val body = JSONObject().put("event", event).put("phase", phase)
            .put("id", active?.id ?: "").put("error", failure)
        if (event == "stream" || event == "answer") body.put("text", response)
        // Per-token updates never need disk metadata.
        if (event != "stream") {
            val states = JSONObject()
            for ((id, pack) in packs) {
                val ready = pack.installed()
                states.put(id, JSONObject().put("installed", ready)
                    .put("bytes", if (ready) pack.expected else pack.part.length())
                    .put("total", pack.expected))
            }
            body.put("packs", states)
        }
        runCatching { client?.postMessage(body.toString()) }
    }

    private fun runJob(job: String, action: () -> Unit) {
        cancelled = false
        phase = job
        failure = ""
        response = ""
        send()
        worker.execute {
            val error = try {
                if (!closed && !cancelled) action()
                ""
            } catch (e: LinkageError) {
                "The Qwen runtime is incompatible with this device."
            } catch (e: Exception) {
                if (cancelled) "" else if (job == "download" && e !is java.io.InterruptedIOException &&
                    e.javaClass != java.io.IOException::class.java) "Download interrupted. Check your connection and resume."
                else e.message?.substringBefore("https:")?.take(160) ?: "Operation failed. Please try again."
            }
            ui.post {
                if (closed) return@post
                phase = "idle"
                failure = error
                send(when {
                    job == "download" && error.isEmpty() && active?.installed() == true -> "installed"
                    job == "remove" && error.isEmpty() -> "removed"
                    job != "generating" -> "state"
                    cancelled -> "stopped"
                    error.isNotBlank() -> "failed"
                    else -> "answer"
                })
                response = ""
            }
        }
    }

    private fun cancel() {
        cancelled = true
        if (phase == "generating") runCatching { Engine.stop() }
        val pack = active
        if (phase == "download") Thread { pack?.disconnect() }.start()
    }

    fun close() {
        closed = true
        client = null
        cancel()
    }
}
