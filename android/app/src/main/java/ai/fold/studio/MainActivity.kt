package ai.fold.studio

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var swipeRefresh: SwipeRefreshLayout
    private val appHost: String? by lazy { Uri.parse(BuildConfig.APP_URL).host }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.parseColor("#0F172A")

        swipeRefresh = SwipeRefreshLayout(this).apply {
            setColorSchemeColors(Color.parseColor("#1D4ED8"))
            setOnRefreshListener {
                webView.reload()
            }
        }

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
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val uri = request?.url ?: return false
                    if (uri.scheme != "https") {
                        return true
                    }
                    // Keep app navigation inside WebView; open external links (e.g. GitHub) in browser
                    if (appHost != null && uri.host == appHost) {
                        return false
                    }
                    startActivity(Intent(Intent.ACTION_VIEW, uri))
                    return true
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    swipeRefresh.isRefreshing = false
                }

                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    error: WebResourceError?
                ) {
                    if (request?.isForMainFrame == true) {
                        swipeRefresh.isRefreshing = false
                        val offlineHtml = """
                            <!doctype html>
                            <html>
                            <head>
                              <meta name="viewport" content="width=device-width,initial-scale=1"/>
                              <style>
                                body { margin:0; font-family:system-ui,sans-serif; background:#f8fafc; color:#0f172a;
                                       display:flex; align-items:center; justify-content:center; min-height:100vh; padding:24px; }
                                .card { background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:24px;
                                        max-width:340px; text-align:center; }
                                h1 { font-size:18px; margin:0 0 8px; }
                                p { font-size:13px; color:#475569; margin:0 0 16px; line-height:1.5; }
                                button { background:#1d4ed8; color:#fff; border:0; border-radius:8px; padding:10px 16px;
                                         font-size:13px; font-weight:600; }
                              </style>
                            </head>
                            <body>
                              <div class="card">
                                <h1>Unable to reach Fold AI Studio</h1>
                                <p>Check your internet connection and swipe down or tap retry.</p>
                                <button onclick="location.href='${BuildConfig.APP_URL}'">Retry</button>
                              </div>
                            </body>
                            </html>
                        """.trimIndent()
                        view?.loadDataWithBaseURL(null, offlineHtml, "text/html", "UTF-8", null)
                    }
                }
            }
        }

        swipeRefresh.addView(webView)
        setContentView(swipeRefresh)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(BuildConfig.APP_URL)
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
