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
import app.fold.studio.FoldPrompt
import app.fold.studio.ModelPack
import org.json.JSONObject
import java.io.File
import java.util.concurrent.Executors

/** A single native job at a time. The page can select only IDs in the signed catalog. */
class FoldBridge(dir: File, assets: AssetManager) {
    private val packs = ModelPack.catalog(dir, assets.open("fold.tsv"))
    private val ui = Handler(Looper.getMainLooper())
    private var client: JavaScriptReplyProxy? = null
    private var phase = "idle"
    private var failure = ""
    private var response = ""
    private var limited = false
    private val idleRelease = Runnable { releaseWeights() }
    private var active: ModelPack? = null
    @Volatile private var cancelled = false
    @Volatile private var closed = false

    companion object {
        private val worker = Executors.newSingleThreadExecutor()
        // Only the worker touches the cache, never the main thread.
        private var cached = false
        private fun unload() {
            if (cached) {
                cached = false
                Engine.unload()
            }
        }
    }

    fun attach(view: WebView) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        if (Build.VERSION.SDK_INT < 28 || !Build.SUPPORTED_64_BIT_ABIS.contains("arm64-v8a")) return
        WebViewCompat.addWebMessageListener(view, "FoldModels",
            setOf("https://appassets.androidplatform.net")) { _, message, _, isMainFrame, reply ->
            if (!isMainFrame || closed) return@addWebMessageListener
            val raw = runCatching { message.data }.getOrNull() ?: return@addWebMessageListener
            if (raw.length > 32000) return@addWebMessageListener
            val request = runCatching { JSONObject(raw) }.getOrNull() ?: return@addWebMessageListener
            client = reply
            val op = request.optString("op")
            if (op == "status") { send(); return@addWebMessageListener }
            if (op == "release") { releaseWeights(); return@addWebMessageListener }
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
                "remove" -> runJob("remove") { unload(); pack.remove() }
                "chat" -> {
                    val turns = request.optJSONArray("turns") ?: return@addWebMessageListener
                    if (turns.length() !in 1..13 || turns.length() % 2 != 1 || !pack.installed()) {
                        failure = "Install this model before sending a message."
                        send("failed")
                        return@addWebMessageListener
                    }
                    val messages = Array(turns.length()) { turns.optString(it) }
                    val prompt = FoldPrompt.format(pack.id, *messages)
                    val budget = if (FoldPrompt.code(messages.last())) 4096 else 3072
                    ui.removeCallbacks(idleRelease)
                    runJob("generating") {
                        val engine = Engine({ partial ->
                            ui.post { if (!closed && !cancelled) { response = partial; send("stream") } }
                        }, { cancelled || closed })
                        if (!cancelled && !closed) {
                            cached = true
                            val text = engine.generate(pack.file.absolutePath, prompt, budget)
                            if (text.isBlank()) throw IllegalStateException("Fold returned no text. Try a shorter prompt.")
                            ui.post { response = text; limited = engine.reachedLimit() }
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
        if (event == "answer") body.put("limited", limited)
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
        limited = false
        response = ""
        send()
        worker.execute {
            val error = try {
                if (!closed && !cancelled) action()
                ""
            } catch (e: LinkageError) {
                "The Fold runtime is incompatible with this device."
            } catch (e: Exception) {
                if (cancelled) "" else if (job == "download" && e !is java.io.InterruptedIOException &&
                    e.javaClass != java.io.IOException::class.java) "Download interrupted. Check your connection and resume."
                else e.message?.substringBefore("https:")?.take(160) ?: "Operation failed. Please try again."
            }
            ui.post {
                if (closed) return@post
                if (job == "generating") {
                    if (error.isNotEmpty()) releaseWeights()
                    else ui.postDelayed(idleRelease, 60_000L)
                }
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

    fun releaseWeights() {
        ui.removeCallbacks(idleRelease)
        worker.execute { unload() }
    }

    fun close() {
        closed = true
        client = null
        cancel()
        releaseWeights()
    }
}
