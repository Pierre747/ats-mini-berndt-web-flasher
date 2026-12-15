package io.github.pierre747.atsflasher;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.WindowInsets;
import android.widget.FrameLayout;

import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;

/**
 * The offline kit (one HTML file built by `npm run kit`, the author's two verified firmware archives inside)
 * shown in a WebView, with two small bridges the WebView lacks: USB serial (UsbBridge) and saving files (FilesBridge).
 *
 * The page is served from assets under https://appassets.androidplatform.net/, a name Android reserves for local
 * content, so the page is a secure context. Nothing is fetched from the network: the app has no INTERNET permission.
 */
public final class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String HOME = "https://" + HOST + "/";
    private static final int PICK_FILE = 1;

    private WebView web;
    private UsbBridge usb;
    private ValueCallback<Uri[]> pendingPick;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        int background = Color.parseColor("#07060b");
        web.setBackgroundColor(background);
        // Android 15 draws apps edge to edge (behind the status and navigation bars): keep the page out of them,
        // otherwise its header sits under the status bar and cannot be reached.
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(background);
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        } else {
            root.setFitsSystemWindows(true);
        }
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportMultipleWindows(false);
        s.setMediaPlaybackRequiresUserGesture(true);

        usb = new UsbBridge(this, web);
        web.addJavascriptInterface(usb, "AtsUsb");
        web.addJavascriptInterface(new FilesBridge(this), "AtsFiles");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (!HOST.equals(u.getHost())) return blocked();
                String path = u.getPath();
                if (path == null || path.equals("/") || path.equals("/index.html")) return asset("index.html", "text/html");
                return blocked();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (HOST.equals(u.getHost())) return false;
                // Documentation, guestbook...: the phone's browser, when there is a network.
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (ActivityNotFoundException e) {
                    /* no browser */
                }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            // "Use my own file": the system file picker.
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (pendingPick != null) pendingPick.onReceiveValue(null);
                pendingPick = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("*/*");
                try {
                    startActivityForResult(pick, PICK_FILE);
                } catch (ActivityNotFoundException e) {
                    pendingPick = null;
                    return false;
                }
                return true;
            }
        });

        web.loadUrl(HOME);
    }

    private WebResourceResponse asset(String name, String mime) {
        try {
            InputStream in = getAssets().open(name);
            WebResourceResponse r = new WebResourceResponse(mime, "utf-8", in);
            r.setResponseHeaders(Collections.singletonMap("Cache-Control", "no-store"));
            return r;
        } catch (IOException e) {
            return blocked();
        }
    }

    private static WebResourceResponse blocked() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), null);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == PICK_FILE && pendingPick != null) {
            Uri[] picked = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            pendingPick.onReceiveValue(picked);
            pendingPick = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        usb.dispose();
        web.destroy();
        super.onDestroy();
    }
}
