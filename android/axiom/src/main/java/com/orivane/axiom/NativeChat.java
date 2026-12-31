package com.orivane.axiom;

import android.app.Activity;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.webkit.*;
import java.util.function.Consumer;

// Only the user's submitted questions cross this channel. No JS interface or remote device actions.
final class NativeChat {
    private static final String ORIGIN = "https://jessicaridelle-beep.github.io";
    private static final String URL = ORIGIN + "/Nexus-ai/axiom-talk.html";
    private final WebView view;
    private final Handler timer = new Handler(Looper.getMainLooper());
    private Consumer<String> callback;
    private boolean ready, closed;
    private String pending;
    private WebMessagePort port;

    NativeChat(Activity activity) {
        view = new WebView(activity);
        WebSettings settings = view.getSettings();
        settings.setAllowFileAccess(false); settings.setAllowContentAccess(false);
        settings.setJavaScriptEnabled(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) { return true; }
            @Override public void onPageFinished(WebView w, String url) {
                if (closed || ready || !URL.equals(url) || !URL.equals(w.getUrl())) return;
                ready = true;
                if (pending != null) deliver();
            }
            @Override public void onReceivedError(WebView w, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) finish(null);
            }
        });
    }
    boolean busy() { return callback != null; }
    void ask(String text,String tone,Consumer<String> complete) {
        callback = complete;
        pending = "AXIOM/1 " + tone + "\n" + text;
        timer.postDelayed(() -> finish(null), 65000);
        if (!ready) view.loadUrl(URL); else deliver();
    }
    private void deliver() {
        if (closed || !URL.equals(view.getUrl())) { finish(null); return; }
        WebMessagePort[] pair = view.createWebMessageChannel();
        port = pair[0];
        port.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
            @Override public void onMessage(WebMessagePort sender, WebMessage message) {
                if (closed || sender != port) return;
                String value = message.getData();
                finish(value != null && !value.isEmpty() && value.length() <= 50000 ? value : null);
            }
        });
        view.postWebMessage(new WebMessage(pending, new WebMessagePort[]{pair[1]}),Uri.parse(ORIGIN));
        pending = null;
    }
    private void finish(String reply) {
        timer.removeCallbacksAndMessages(null);
        if (port != null) { port.close(); port = null; }
        Consumer<String> done = callback; callback = null; pending = null;
        if (!closed && done != null) done.accept(reply);
    }
    void destroy() {
        closed = true; finish(null); view.stopLoading(); view.destroy();
    }
}
