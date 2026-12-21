package ai.fold.studio

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import android.provider.Settings
import android.webkit.WebView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.URI
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.FutureTask
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import javax.net.ssl.HttpsURLConnection

/** Only the local main frame can read these public endpoints. No browser navigation,
 * WebView cookies, redirects, arbitrary destinations or chat history. */
class LiveSearch(private val host: Activity) : AutoCloseable {
    private val pool = ThreadPoolExecutor(3, 3, 30L, TimeUnit.SECONDS, ArrayBlockingQueue(6))
        .apply { allowCoreThreadTimeOut(true) }
    private val pending = ConcurrentHashMap<String, FutureTask<Unit>>()
    private val paths = mapOf(
        "www.pmindia.gov.in" to "/en/pms-profile/",
        "www.usa.gov" to "/presidents",
        "en.wikipedia.org" to "/w/api.php",
        "geocoding-api.open-meteo.com" to "/v1/search",
        "api.open-meteo.com" to "/v1/forecast",
        "api.frankfurter.dev" to "/v2/rates",
        "news.google.com" to "/rss/search"
    )

    private fun connected(): Boolean {
        val manager = host.getSystemService(ConnectivityManager::class.java) ?: return false
        val caps = manager.getNetworkCapabilities(manager.activeNetwork) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
    }

    private fun settings() {
        fun launch(action: String): Boolean = try {
            host.startActivity(Intent(action))
            true
        } catch (_: ActivityNotFoundException) {
            false
        } catch (_: SecurityException) {
            false
        }
        if (Build.VERSION.SDK_INT >= 29 && launch(Settings.Panel.ACTION_INTERNET_CONNECTIVITY)) return
        launch(Settings.ACTION_WIRELESS_SETTINGS)
    }

    private fun read(address: String): String {
        require(address.length in 1..8192)
        val uri = URI(address)
        val domain = requireNotNull(uri.host)
        require(uri.scheme == "https" && uri.rawAuthority == domain && uri.rawFragment == null &&
            paths[domain] == uri.rawPath && domain in paths)
        val connection = uri.toURL().openConnection() as HttpsURLConnection
        try {
            connection.instanceFollowRedirects = false
            connection.useCaches = false
            connection.connectTimeout = 4500
            connection.readTimeout = 5500
            connection.setRequestProperty("User-Agent",
                "FoldStudio/1.7.0 (https://github.com/AryanKumar1234/Fold-Studio)")
            require(connection.responseCode == 200)
            val output = ByteArrayOutputStream()
            val deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(6)
            connection.inputStream.use { input ->
                val buffer = ByteArray(8192)
                while (true) {
                    check(!Thread.currentThread().isInterrupted && System.nanoTime() < deadline)
                    val n = input.read(buffer)
                    if (n < 0) break
                    require(output.size() + n <= 768 * 1024)
                    output.write(buffer, 0, n)
                }
            }
            return output.toString("UTF-8")
        } finally {
            connection.disconnect()
        }
    }

    fun attach(view: WebView) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        WebViewCompat.addWebMessageListener(view, "FoldSearch",
            setOf("https://appassets.androidplatform.net")) { _, message, _, main, reply ->
            if (!main || host.isFinishing || host.isDestroyed) return@addWebMessageListener
            val request = runCatching { JSONObject(message.data ?: "") }.getOrNull()
                ?: return@addWebMessageListener
            val id = request.optString("id").take(80)
            when (request.optString("op")) {
                "settings" -> settings()
                "cancel" -> pending.remove(id)?.cancel(true)
                "read" -> {
                    if (id.isBlank() || pending.containsKey(id)) return@addWebMessageListener
                    fun respond(result: String) {
                        if (!host.isFinishing && !host.isDestroyed) runCatching { reply.postMessage(result) }
                    }
                    val task = FutureTask<Unit> {
                        val result = JSONObject().put("id", id)
                        try {
                            if (!connected()) result.put("state", "offline")
                            else result.put("body", read(request.optString("url"))).put("state", "ok")
                        } catch (_: Exception) {
                            result.put("state", "failed")
                        }
                        val data = result.toString()
                        view.post { if (pending.remove(id) != null) respond(data) }
                        Unit
                    }
                    pending[id] = task
                    try {
                        pool.execute(task)
                    } catch (_: RejectedExecutionException) {
                        pending.remove(id)
                        respond(JSONObject().put("id",id).put("state","failed").toString())
                    }
                }
            }
            Unit
        }
    }

    override fun close() {
        pending.values.forEach { it.cancel(true) }
        pending.clear()
        pool.shutdownNow()
    }
}
