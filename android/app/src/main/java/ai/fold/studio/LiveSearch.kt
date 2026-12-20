package ai.fold.studio

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.WebView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

/** A local connectivity check and a fixed Google search destination.
 * The bridge accepts one question. It never reads messages or receives arbitrary URLs.
 */
class LiveSearch(private val host: Activity) {
    private fun connected(): Boolean {
        val manager = host.getSystemService(ConnectivityManager::class.java) ?: return false
        val caps = manager.getNetworkCapabilities(manager.activeNetwork) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
    }

    private fun launch(intent: Intent): Boolean = try {
        host.startActivity(intent)
        true
    } catch (_: ActivityNotFoundException) {
        false
    } catch (_: SecurityException) {
        false
    }

    private fun settings(): Boolean {
        if (Build.VERSION.SDK_INT >= 29 && launch(Intent(Settings.Panel.ACTION_INTERNET_CONNECTIVITY))) return true
        return launch(Intent(Settings.ACTION_WIRELESS_SETTINGS))
    }

    fun attach(view: WebView) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return
        WebViewCompat.addWebMessageListener(view, "FoldSearch",
            setOf("https://appassets.androidplatform.net")) { _, message, _, main, reply ->
            if (!main || host.isFinishing || host.isDestroyed) return@addWebMessageListener
            val request = runCatching { JSONObject(message.data ?: "") }.getOrNull()
                ?: return@addWebMessageListener
            val id = request.optString("id").take(80)
            val result = when (request.optString("op")) {
                "settings" -> if (settings()) "settings" else "failed"
                "search" -> {
                    val query = request.optString("query").trim()
                    if (query.isEmpty() || query.length > 3000) "failed"
                    else if (!runCatching { connected() }.getOrDefault(false)) "offline"
                    else {
                        val uri = Uri.Builder().scheme("https").authority("www.google.com")
                            .path("/search").appendQueryParameter("q",query).build()
                        if (launch(Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE)))
                            "opened" else "failed"
                    }
                }
                else -> "failed"
            }
            runCatching {
                reply.postMessage(JSONObject().put("id",id).put("state",result).toString())
            }
        }
    }
}
