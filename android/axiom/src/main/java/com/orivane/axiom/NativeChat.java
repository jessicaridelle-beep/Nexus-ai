package com.orivane.axiom;

import android.app.Activity;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.webkit.*;
import java.util.List;
import java.util.function.Consumer;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

// No JS interface, file access or incoming navigation. Responses go only to review UI.
final class NativeChat {
    private static final String ORIGIN = "https://jessicaridelle-beep.github.io";
    private static final String URL = ORIGIN + "/Nexus-ai/axiom-talk.html?v=3";
    private final WebView view;
    private final Handler timer = new Handler(Looper.getMainLooper());
    private Consumer<String> callback;
    private boolean ready, closed;
    private String pending;
    private StringBuilder pixels;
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
    void ask(String mode,String text,String tone,List<String> tools,String screenshot,Consumer<String> complete) {
        if (closed || busy()) { complete.accept(null); return; }
        callback = complete;
        try {
            JSONObject envelope=new JSONObject().put("mode",mode).put("text",text)
                .put("tone",tone).put("tools",new JSONArray(tools));
            if ("vision".equals(mode)) envelope.put("image",screenshot);
            if ("image".equals(mode)) pixels=new StringBuilder();
            pending="AXIOM/2 "+envelope.toString();
            timer.postDelayed(() -> finish(null),65000);
            if (!ready) view.loadUrl(URL); else deliver();
        } catch (RuntimeException | JSONException ex) { finish(null); }
    }
    private void deliver() {
        if (closed || !URL.equals(view.getUrl())) { finish(null); return; }
        try {
            WebMessagePort[] pair=view.createWebMessageChannel();
            port=pair[0];
            port.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                @Override public void onMessage(WebMessagePort sender, WebMessage message) {
                    if (closed || sender!=port) return;
                    String value=message.getData();
                    if (value==null || value.isEmpty() || value.length()>50004) { finish(null); return; }
                    if (pixels!=null && !"quota".equals(value)) {
                        if ("end".equals(value)) { finish(pixels.length()>0?pixels.toString():null); return; }
                        if (!value.startsWith("part\n") || value.length()<=5 || pixels.length()+value.length()-5>6000000) {
                            finish(null); return;
                        }
                        pixels.append(value,5,value.length());
                        return;
                    }
                    finish(value);
                }
            });
            view.postWebMessage(new WebMessage(pending,new WebMessagePort[]{pair[1]}),Uri.parse(ORIGIN));
            pending=null;
        } catch (RuntimeException ex) { finish(null); }
    }
    private void finish(String reply) {
        timer.removeCallbacksAndMessages(null);
        if (port!=null) { port.close(); port=null; }
        Consumer<String> done=callback; callback=null; pending=null; pixels=null;
        if (!closed && done!=null) done.accept(reply);
    }
    void destroy() {
        closed=true; finish(null); view.stopLoading(); view.destroy();
    }
}
