package ai.fold.studio

import android.content.Intent
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

/** Only explicit chat export and share actions use a system picker. */
class ChatFiles(private val host: AppCompatActivity) {
    private var export: String? = null

    private fun message(s: String) = Toast.makeText(host, s, Toast.LENGTH_SHORT).show()

    private val create = host.registerForActivityResult(
        ActivityResultContracts.CreateDocument("text/markdown")
    ) { uri ->
        val text = export
        export = null
        if (uri != null && text != null) {
            Thread {
                val saved = runCatching {
                    val stream = requireNotNull(host.contentResolver.openOutputStream(uri))
                    stream.bufferedWriter(Charsets.UTF_8).use { it.write(text) }
                }.isSuccess
                host.runOnUiThread {
                    if (!host.isDestroyed) message(if (saved) "Chat exported" else "Could not save chat")
                }
            }.start()
        }
    }

    fun attach(view: WebView) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        WebViewCompat.addWebMessageListener(view, "FoldFiles",
            setOf("https://appassets.androidplatform.net")) { _, msg, _, main, _ ->
            if (!main || host.isFinishing || host.isDestroyed) return@addWebMessageListener
            val data = runCatching { JSONObject(msg.data ?: "") }.getOrNull() ?: return@addWebMessageListener
            val title = data.optString("title").replace('/', '-').take(80).ifBlank { "Fold chat" }
            val text = data.optString("text")
            if (text.isEmpty()) return@addWebMessageListener
            try {
                when (data.optString("action")) {
                    "save" -> if (export == null) {
                        export = text
                        create.launch(title + ".md")
                    }
                    "share" -> {
                        if (text.length > 100000) {
                            message("This chat is large. Use Export Markdown instead.")
                            return@addWebMessageListener
                        }
                        val intent = Intent(Intent.ACTION_SEND).setType("text/plain")
                            .putExtra(Intent.EXTRA_SUBJECT, title).putExtra(Intent.EXTRA_TEXT, text)
                        host.startActivity(Intent.createChooser(intent, "Share chat"))
                    }
                }
            } catch (e: Exception) {
                export = null
                message("Could not open the system picker. Try Copy chat.")
            }
        }
    }
}
