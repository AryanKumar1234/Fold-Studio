package ai.fold.studio

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.widget.FrameLayout
import android.webkit.MimeTypeMap
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewAssetLoader
import java.io.IOException

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var foldBridge: FoldBridge
    private val chatFiles = ChatFiles(this)
    private val liveSearch = LiveSearch(this)
    private val localHost = "appassets.androidplatform.net"
    private val localEntryUrl = "https://$localHost/index.html"

    private fun guessMimeType(path: String): String {
        val lower = path.lowercase()
        return when {
            lower.endsWith(".html") -> "text/html"
            lower.endsWith(".js") || lower.endsWith(".mjs") -> "application/javascript"
            lower.endsWith(".css") -> "text/css"
            lower.endsWith(".json") || lower.endsWith(".webmanifest") -> "application/json"
            lower.endsWith(".svg") -> "image/svg+xml"
            lower.endsWith(".png") -> "image/png"
            lower.endsWith(".woff2") -> "font/woff2"
            lower.endsWith(".woff") -> "font/woff"
            lower.endsWith(".ico") -> "image/x-icon"
            else -> {
                val ext = MimeTypeMap.getFileExtensionFromUrl(lower)
                MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "application/octet-stream"
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.parseColor("#FAF9F6")
        androidx.core.view.WindowCompat.setDecorFitsSystemWindows(window, false)
        androidx.core.view.WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightStatusBars = true

        val assetLoader = WebViewAssetLoader.Builder()
            .setDomain(localHost)
            .addPathHandler("/") { rawPath ->
                val normalized = rawPath.trimStart('/').ifEmpty { "index.html" }
                if (normalized.contains("..")) {
                    return@addPathHandler WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", emptyMap(), null)
                }
                val assetPath = "web/$normalized"
                try {
                    val stream = assets.open(assetPath)
                    val mime = guessMimeType(normalized)
                    WebResourceResponse(mime, "UTF-8", stream)
                } catch (_: IOException) {
                    // SPA route fallback to index.html for client-side navigation
                    if (!normalized.contains('.') && !normalized.startsWith("api/")) {
                        try {
                            val fallback = assets.open("web/index.html")
                            WebResourceResponse("text/html", "UTF-8", fallback)
                        } catch (_: IOException) {
                            null
                        }
                    } else {
                        null
                    }
                }
            }
            .build()

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.setSupportZoom(false)
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView?,
                    request: WebResourceRequest?
                ): WebResourceResponse? {
                    val uri = request?.url ?: return null
                    if (uri.scheme == "https" && uri.host == localHost) {
                        return assetLoader.shouldInterceptRequest(uri)
                    }
                    return super.shouldInterceptRequest(view, request)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val uri = request?.url ?: return false
                    if (uri.scheme == "https" && uri.host == localHost) {
                        return false
                    }
                    if (uri.scheme == "https" || uri.scheme == "http") {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                    }
                    return true
                }
            }
        }

        foldBridge = FoldBridge(filesDir, assets)
        foldBridge.attach(webView)
        chatFiles.attach(webView)
        liveSearch.attach(webView)
        // Keep the whole WebView inside the usable window, including when the IME opens.
        val viewport = FrameLayout(this).apply { addView(webView) }
        androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(viewport) { view, insets ->
            val types = androidx.core.view.WindowInsetsCompat.Type.systemBars() or
                androidx.core.view.WindowInsetsCompat.Type.displayCutout() or
                androidx.core.view.WindowInsetsCompat.Type.ime()
            val pad = insets.getInsets(types)
            view.setPadding(pad.left, pad.top, pad.right, pad.bottom)
            insets
        }
        setContentView(viewport)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            private var waiting = false

            override fun handleOnBackPressed() {
                if (waiting) return
                waiting = true
                // React tabs and the model sheet share a single WebView URL.
                webView.evaluateJavascript("typeof window.foldBack === 'function' && window.foldBack()") { handled ->
                    waiting = false
                    if (isDestroyed || isFinishing || handled == "true") return@evaluateJavascript
                    if (webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        isEnabled = false
                        try {
                            onBackPressedDispatcher.onBackPressed()
                        } finally {
                            // On Android 12+ Back at the root may only background the app.
                            isEnabled = true
                        }
                    }
                }
            }
        })

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(localEntryUrl)
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onStop() {
        foldBridge.releaseWeights()
        super.onStop()
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (level >= android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW && ::foldBridge.isInitialized) foldBridge.releaseWeights()
    }

    override fun onDestroy() {
        liveSearch.close()
        foldBridge.close()
        webView.destroy()
        super.onDestroy()
    }
}
