package com.orivane.app;

import android.app.Activity;
import android.content.*;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.*;
import android.text.InputType;
import android.util.Base64;
import android.view.*;
import android.view.inputmethod.*;
import android.webkit.*;
import android.widget.*;
import org.json.JSONObject;
import java.io.InputStream;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

public final class MainActivity extends Activity {
    private static final String HOME = "https://jessicaridelle-beep.github.io/Nexus-ai/";
    private static final String[] MIME_TYPES = {"image/gif", "image/png", "image/jpeg", "image/webp"};
    private static final int PICK_FILE = 2001;
    private static final int BG = 0xff10131c, SURFACE = 0xff191d29, ACCENT = 0xffff9b48;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean(false);
    private WebView web;
    private LinearLayout keyboardPanel;
    private GifInput gifInput;
    private TextView status;
    private ValueCallback<Uri[]> chooser;
    private volatile boolean ready;
    private volatile int generation;
    private boolean destroyed;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL); root.setBackgroundColor(BG);
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        LinearLayout bar = new LinearLayout(this);
        bar.setGravity(Gravity.CENTER_VERTICAL); bar.setPadding(dp(12), dp(4), dp(8), dp(4)); bar.setBackgroundColor(SURFACE);
        ImageView brand = new ImageView(this); brand.setImageResource(R.drawable.ic_orivane); brand.setContentDescription("ORIVANE logo");
        LinearLayout.LayoutParams logoParams = new LinearLayout.LayoutParams(dp(40), dp(40)); logoParams.setMarginEnd(dp(8));
        bar.addView(brand, logoParams);
        TextView title = new TextView(this); title.setText("ORIVANE"); title.setTextColor(ACCENT); title.setTextSize(17); title.setGravity(Gravity.CENTER_VERTICAL);
        bar.addView(title, new LinearLayout.LayoutParams(0, dp(48), 1));
        Button gif = new Button(this); gif.setText("Keyboard GIF"); gif.setAllCaps(false);
        bar.addView(gif); gif.setOnClickListener(v -> openKeyboard());
        Button refresh = new Button(this); refresh.setText("↻"); refresh.setContentDescription("Reload ORIVANE");
        refresh.setOnClickListener(v -> web.reload()); bar.addView(refresh);
        root.addView(bar);

        web = new MediaWebView(this); web.setBackgroundColor(BG);
        root.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        keyboardPanel = new LinearLayout(this); keyboardPanel.setOrientation(LinearLayout.VERTICAL);
        keyboardPanel.setPadding(dp(12), dp(8), dp(12), dp(8)); keyboardPanel.setBackgroundColor(SURFACE);
        TextView help = new TextView(this); help.setText("Choose a GIF in the Gboard GIF tab. It will become an attachment, not automatically send.");
        help.setTextColor(Color.WHITE); keyboardPanel.addView(help);
        gifInput = new GifInput(); gifInput.setSingleLine(true); gifInput.setInputType(InputType.TYPE_CLASS_TEXT);
        gifInput.setHint("Tap here to open Gboard"); gifInput.setTextColor(Color.WHITE);
        gifInput.setContentDescription("Native Gboard GIF input");
        keyboardPanel.addView(gifInput, new LinearLayout.LayoutParams(-1, dp(52)));
        Button close = new Button(this); close.setText("Close keyboard"); close.setAllCaps(false);
        close.setOnClickListener(v -> { closeKeyboard(); if (busy.get()) { generation++; status.setText("Attachment cancelled."); } }); keyboardPanel.addView(close);
        keyboardPanel.setVisibility(View.GONE); root.addView(keyboardPanel);
        status = new TextView(this); status.setText("Select a GIF from the normal message box, or use Keyboard GIF.");
        status.setTextColor(0xffd3d8e3); status.setTextSize(12); status.setPadding(dp(12), dp(5), dp(12), dp(5));
        status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE); root.addView(status);
        setContentView(root);
        configureWeb();
        web.loadUrl(HOME);
    }

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private static boolean trusted(String url) {
        if (url == null) return false;
        Uri u = Uri.parse(url);
        String p = u.getPath();
        return "https".equalsIgnoreCase(u.getScheme()) && "jessicaridelle-beep.github.io".equalsIgnoreCase(u.getHost())
                && (u.getPort() == -1 || u.getPort() == 443) && u.getUserInfo() == null
                && p != null && (p.equals("/Nexus-ai") || p.startsWith("/Nexus-ai/"));
    }
    private void configureWeb() {
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        WebView.setWebContentsDebuggingEnabled(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                if (!req.isForMainFrame()) return false;
                String url = req.getUrl().toString();
                if (trusted(url)) return false;
                // Only a user tap on the trusted setup page can open the companion.
                if (req.hasGesture() && trusted(v.getUrl()) && "axiom://setup".equals(url)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("axiom://setup"))
                                .setPackage("com.orivane.axiom"));
                    } catch (ActivityNotFoundException | SecurityException ex) {
                        status.setText("Install AXIOM for Android first, then open setup again.");
                    }
                    return true;
                }
                if ("https".equalsIgnoreCase(req.getUrl().getScheme()) && req.hasGesture()) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, req.getUrl())); }
                    catch (ActivityNotFoundException ignored) { status.setText("No browser found for this link."); }
                }
                return true;
            }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap icon) {
                ready = false; generation++;
                if (!trusted(url)) { v.stopLoading(); v.loadUrl(HOME); }
            }
            @Override public void onPageFinished(WebView v, String url) {
                ready = trusted(url) && trusted(v.getUrl());
                if (ready && !busy.get()) status.setText("Ready · GIFs in the message box; Keyboard GIF is the backup.");
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) { ready = false; status.setText("Could not load ORIVANE. Check your connection and reload."); }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (!trusted(w.getUrl())) return false;
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = callback;
                try { startActivityForResult(params.createIntent(), PICK_FILE); }
                catch (ActivityNotFoundException e) { chooser.onReceiveValue(null); chooser=null; }
                return true;
            }
        });
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK_FILE && chooser != null) {
            Uri[] chosen = WebChromeClient.FileChooserParams.parseResult(result, data);
            ValueCallback<Uri[]> callback = chooser; chooser = null;
            callback.onReceiveValue(trusted(web.getUrl()) ? chosen : null);
        }
    }
    private void openKeyboard() {
        if (!ready || !trusted(web.getUrl())) { status.setText("Wait for ORIVANE to finish loading."); return; }
        if (busy.get()) { status.setText("An attachment is already being prepared."); return; }
        keyboardPanel.setVisibility(View.VISIBLE);
        gifInput.setText(""); gifInput.requestFocus();
        InputMethodManager imm = (InputMethodManager)getSystemService(INPUT_METHOD_SERVICE);
        imm.restartInput(gifInput);
        gifInput.post(() -> imm.showSoftInput(gifInput, InputMethodManager.SHOW_IMPLICIT));
    }
    private void closeKeyboard() {
        ((InputMethodManager)getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(gifInput.getWindowToken(), 0);
        gifInput.clearFocus(); gifInput.setText(""); keyboardPanel.setVisibility(View.GONE);
    }

    private static void advertiseMimes(EditorInfo info) {
        info.contentMimeTypes = MIME_TYPES.clone();
        if (info.extras == null) info.extras = new Bundle();
        info.extras.putStringArray("androidx.core.view.inputmethod.EditorInfoCompat.CONTENT_MIME_TYPES", MIME_TYPES.clone());
        info.extras.putStringArray("android.support.v13.view.inputmethod.EditorInfoCompat.CONTENT_MIME_TYPES", MIME_TYPES.clone());
    }
    private static boolean isTextEditor(EditorInfo info) {
        int type = info.inputType;
        if ((type & InputType.TYPE_MASK_CLASS) != InputType.TYPE_CLASS_TEXT) return false;
        int variation = type & InputType.TYPE_MASK_VARIATION;
        return variation != InputType.TYPE_TEXT_VARIATION_PASSWORD &&
                variation != InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD &&
                variation != InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD;
    }
    private final class MediaWebView extends WebView {
        MediaWebView(Context context) { super(context); }
        @Override public InputConnection onCreateInputConnection(EditorInfo info) {
            InputConnection base = super.onCreateInputConnection(info);
            if (base == null || !ready || !isTextEditor(info)) return base;
            advertiseMimes(info);
            return mediaConnection(base, true);
        }
    }
    private final class GifInput extends EditText {
        GifInput() { super(MainActivity.this); }
        @Override public InputConnection onCreateInputConnection(EditorInfo info) {
            InputConnection base = super.onCreateInputConnection(info);
            if (base == null) return null;
            advertiseMimes(info);
            return mediaConnection(base, false);
        }
    }
    private InputConnection mediaConnection(InputConnection base, boolean direct) {
        return new InputConnectionWrapper(base, false) {
            @Override public boolean commitContent(InputContentInfo content, int flags, Bundle opts) {
                if (!ready || content == null || content.getDescription() == null) return false;
                boolean accepted = false;
                for (String mime : MIME_TYPES) if (content.getDescription().hasMimeType(mime)) accepted = true;
                Uri uri = content.getContentUri();
                if (!accepted || uri == null || !"content".equals(uri.getScheme()) || !busy.compareAndSet(false, true)) return false;
                final int page = generation;
                final boolean grant = (flags & InputConnection.INPUT_CONTENT_GRANT_READ_URI_PERMISSION) != 0;
                try {
                    if (grant) content.requestPermission();
                    runOnUiThread(() -> {
                        if (!validPage(page)) { release(content, grant); finish("Page changed; attachment cancelled."); return; }
                        if (!direct) {
                            readImeContent(content, grant, uri, page, false);
                            return;
                        }
                        // WebView's EditorInfo does not expose the HTML element ID. Before reading
                        // a URI, verify that the normal composer, not a login/search field, is focused.
                        web.evaluateJavascript("(function(){return document.activeElement===document.getElementById('promptInput')&&document.getElementById('promptInput')!==null;})()", result -> {
                            if (!validPage(page) || !"true".equals(result)) {
                                release(content, grant); finish("Select the message box to insert a GIF."); return;
                            }
                            readImeContent(content, grant, uri, page, true);
                        });
                    });
                    return true;
                } catch (RuntimeException e) {
                    release(content, grant); busy.set(false);
                    runOnUiThread(() -> { if (!destroyed) status.setText("Gboard did not grant access to the image."); });
                    return false;
                }
            }
        };
    }
    private void release(InputContentInfo content, boolean grant) {
        if (grant) try { content.releasePermission(); } catch (RuntimeException ignored) {}
    }
    private void readImeContent(InputContentInfo content, boolean grant, Uri uri, int page, boolean direct) {
        status.setText("Reading GIF from Gboard…");
        try {
            io.execute(() -> {
                MediaPayload payload = null;
                try (InputStream stream = getContentResolver().openInputStream(uri)) {
                    payload = MediaPayload.read(stream);
                } catch (Exception ignored) {
                    runOnUiThread(() -> finish("Could not read the image (supported formats, up to 8 MB)."));
                } finally {
                    release(content, grant);
                }
                if (payload != null) {
                    MediaPayload finalPayload = payload;
                    runOnUiThread(() -> transfer(finalPayload, page, direct));
                }
            });
        } catch (RuntimeException e) {
            release(content, grant); finish("Attachment cancelled.");
        }
    }

    // No JavaScript interface exposed to web pages. Native code only evaluates harmless,
    // escaped data snippets against the project's trusted top-level HTTPS origin.
    private boolean validPage(int page) { return !destroyed && ready && generation == page && trusted(web.getUrl()); }
    private void transfer(MediaPayload payload, int page, boolean direct) {
        if (!validPage(page)) { finish("Page changed; attachment cancelled."); return; }
        if (!direct) closeKeyboard();
        status.setText("Preparing animated attachment…");
        String key = "__orivaneNative_" + UUID.randomUUID().toString().replace("-", "");
        String encoded = Base64.encodeToString(payload.bytes, Base64.NO_WRAP);
        web.evaluateJavascript("(function(){if(typeof orivaneAttachImage!=='function')return false;window[" + JSONObject.quote(key) + "]=[];return true;})()", result -> {
            if (!"true".equals(result)) { finish("ORIVANE attachment handler unavailable. Reload the page."); return; }
            transferChunk(payload, page, key, encoded, 0, direct);
        });
    }
    private void transferChunk(MediaPayload payload, int page, String key, String encoded, int start, boolean direct) {
        if (!validPage(page)) { finish("Page changed; attachment cancelled."); return; }
        String quotedKey = JSONObject.quote(key);
        if (start < encoded.length()) {
            int end = Math.min(encoded.length(), start + 65536);
            String chunk = JSONObject.quote(encoded.substring(start, end));
            web.evaluateJavascript("(function(){var a=window[" + quotedKey + "];if(!Array.isArray(a))return false;a.push(" + chunk + ");return true;})()", result -> {
                if (!"true".equals(result)) { finish("Attachment interrupted. Try again."); return; }
                transferChunk(payload, page, key, encoded, end, direct);
            });
            return;
        }
        String script = "(function(){try{var a=window[" + quotedKey + "];delete window[" + quotedKey + "];if(!Array.isArray(a))return false;"
                + (direct ? "if(document.activeElement!==document.getElementById('promptInput')||document.getElementById('promptInput')===null)return false;" : "")
                + "var parts=a.map(function(s){var b=atob(s),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;});"
                + "var f=new File(parts," + JSONObject.quote(payload.name) + ",{type:" + JSONObject.quote(payload.mime) + "});"
                + "if(typeof orivaneAttachImage!=='function')return false;orivaneAttachImage(f,f.name);return true;}catch(e){return false;}})()";
        web.evaluateJavascript(script, result -> finish("true".equals(result) ? "Attached to ORIVANE — check the preview, then send." : "Attachment failed. Reload and retry."));
    }
    private void finish(String message) {
        busy.set(false);
        if (!destroyed) status.setText(message);
    }
    @Override public void onBackPressed() {
        if (keyboardPanel.getVisibility() == View.VISIBLE) { closeKeyboard(); if (busy.get()) generation++; return; }
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
    @Override protected void onDestroy() {
        destroyed = true; ready = false; generation++;
        if (chooser != null) { chooser.onReceiveValue(null); chooser=null; }
        io.shutdownNow();
        web.destroy();
        super.onDestroy();
    }
}
