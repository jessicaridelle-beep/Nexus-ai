package com.orivane.axiom;

import android.app.*;
import android.app.role.RoleManager;
import android.content.*;
import android.content.pm.*;
import android.graphics.Color;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.projection.MediaProjectionManager;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import android.graphics.drawable.*;
import android.media.AudioManager;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.text.InputFilter;
import android.view.*;
import android.view.inputmethod.*;
import android.widget.*;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class AxiomActivity extends Activity {
    // Only the non-exported, user-launched shortcut can start dictation on entry.
    public static final class Voice extends AxiomActivity {}
    private boolean voicePending, capturing;
    private String liveGoal;
    private static final int CAPTURE=46, SAVE_IMAGE=47;
    private AlertDialog review;
    private ImageView artwork;
    private byte[] generated;
    private int generation;
    private SharedPreferences.OnSharedPreferenceChangeListener changes;
    private TextView accessInfo;
    private final java.util.Map<String, CheckBox> options = new java.util.LinkedHashMap<>();
    private static final String SITE = "https://jessicaridelle-beep.github.io/Nexus-ai/";
    private static final int DICTATE = 18, WHITE = 0xfff0f5ff, MUTED = 0xffb5c4db, ACCENT = 0xff89caff;
    private static final int PANEL = 0xff111827;
    private EditText input;
    private TextView answer;
    private Button submit;
    private SharedPreferences choices;
    private TextToSpeech speaker;
    private boolean ready, fromMic;
    private AlertDialog setup;
    private NativeChat chat;
    private final boolean french = "fr".equals(Locale.getDefault().getLanguage());

    private String tr(String en, String fr) { return french ? fr : en; }
    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }
    private GradientDrawable background(int color, int radius) {
        GradientDrawable d = new GradientDrawable();
        d.setCornerRadius(dp(radius)); d.setColor(color);
        return d;
    }
    private Button button(String text, String label, View.OnClickListener action) {
        Button b = new Button(this);
        b.setText(text); b.setTextSize(15); b.setAllCaps(false); b.setTextColor(ACCENT);
        b.setMinWidth(0); b.setMinimumWidth(0); b.setPadding(dp(6),0,dp(6),0);
        b.setContentDescription(label); b.setOnClickListener(action);
        b.setFilterTouchesWhenObscured(true);
        return b;
    }
    private TextView label(String text) {
        TextView t = new TextView(this);
        t.setText(text); t.setTextColor(MUTED); t.setTextSize(14);
        t.setPadding(dp(8),dp(8),dp(8),dp(10)); t.setLineSpacing(dp(2),1);
        return t;
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        ScreenFrame.stopLive();
        choices = getSharedPreferences("controls", MODE_PRIVATE);
        changes=(prefs,key)-> {
            if ("disabled".equals(key) && disabled() && !isFinishing()) stopAndClose();
        };
        choices.registerOnSharedPreferenceChangeListener(changes);
        Window w = getWindow();
        w.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
        w.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
        w.setGravity(Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        w.getAttributes().y = dp(12);
        setFinishOnTouchOutside(true);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = background(PANEL, 22); bg.setStroke(dp(1),0xff43516a);
        root.setBackground(bg); root.setPadding(dp(6),dp(4),dp(6),dp(4));
        LinearLayout line = new LinearLayout(this);
        line.setGravity(Gravity.CENTER_VERTICAL);
        root.addView(line);
        ImageButton mark = new ImageButton(this);
        mark.setImageResource(R.drawable.axiom); mark.setPadding(0,0,0,0);
        mark.setBackgroundColor(Color.TRANSPARENT);
        mark.setContentDescription(tr("Open AXIOM on the web","Ouvrir AXIOM sur le Web"));
        mark.setOnClickListener(v -> launch(new Intent(Intent.ACTION_VIEW, Uri.parse(SITE + "?axiom=1"))));
        line.addView(mark,dp(42),dp(48));
        input = new EditText(this);
        input.setSingleLine(true); input.setTextColor(WHITE); input.setTextSize(16);
        input.setHint("AXIOM"); input.setHintTextColor(MUTED); input.setBackgroundColor(Color.TRANSPARENT);
        input.setFilters(new InputFilter[]{new InputFilter.LengthFilter(4000)});
        input.setImeOptions(EditorInfo.IME_ACTION_SEND | EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        input.setOnEditorActionListener((v, id, key) -> {
            if (id == EditorInfo.IME_ACTION_SEND || key != null && key.getKeyCode()==KeyEvent.KEYCODE_ENTER && key.getAction()==KeyEvent.ACTION_DOWN) {
                send(); return true;
            }
            return false;
        });
        line.addView(input,new LinearLayout.LayoutParams(0,dp(48),1));
        line.addView(button(tr("Mic","Micro"),tr("Dictate","Dicter"),v -> dictate()),dp(56),dp(48));
        submit = button("↑",tr("Send","Envoyer"),v -> send());
        submit.setTextSize(21);
        line.addView(submit,dp(44),dp(48));
        line.addView(button("×",tr("Close bar","Fermer la barre"),v -> finish()),dp(42),dp(48));
        LinearLayout tools=new LinearLayout(this);
        tools.setGravity(Gravity.CENTER_VERTICAL);
        root.addView(tools);
        String screen=tr("Screen","Écran"), image=tr("Image","Image");
        tools.addView(button(screen,tr("Review one screenshot","Vérifier une capture"),v->capture()),
            new LinearLayout.LayoutParams(0,dp(46),1));
        Button live=button(tr("Live","Direct"),tr("Start Live Guide","Guide en direct"),v->livePrompt());
        live.setTextColor(0xff83e6cf);
        tools.addView(live,new LinearLayout.LayoutParams(0,dp(46),1));
        tools.addView(button(image,tr("Create an image","Créer une image"),v->imagePrompt()),
            new LinearLayout.LayoutParams(0,dp(46),1));
        tools.addView(button("◎",tr("Visual pointer","Pointeur visuel"),v -> mouse(Command.parse("pointer"))),dp(44),dp(46));
        tools.addView(button("⚙",tr("Setup","Configurer"),v -> showSetup()),dp(44),dp(46));
        Button power=button(tr("Off","Arrêt"),tr("Turn off AXIOM","Désactiver AXIOM"),v->turnOff());
        power.setTextColor(0xffffb9ad);
        tools.addView(power,dp(52),dp(46));
        for (int i=0;i<tools.getChildCount();i++) {
            Button control=(Button)tools.getChildAt(i);
            control.setPadding(dp(2),0,dp(2),0);
            control.setTextSize(14);
            control.setSingleLine(true);
            if (Build.VERSION.SDK_INT>=26) control.setAutoSizeTextTypeUniformWithConfiguration(11,14,1,
                android.util.TypedValue.COMPLEX_UNIT_SP);
        }
        artwork=new ImageView(this);
        artwork.setVisibility(View.GONE);
        artwork.setScaleType(ImageView.ScaleType.FIT_CENTER);
        artwork.setContentDescription(tr("Save generated image","Enregistrer l’image créée"));
        artwork.setOnClickListener(v->saveImage());
        root.addView(artwork,-1,Math.min(dp(245),getResources().getDisplayMetrics().heightPixels/3));
        answer = label(""); answer.setTextIsSelectable(true); answer.setVisibility(View.GONE);
        answer.setMaxHeight(dp(190)); answer.setVerticalScrollBarEnabled(true);
        answer.setMovementMethod(android.text.method.ScrollingMovementMethod.getInstance());
        answer.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        root.addView(answer);
        setContentView(root);
        w.setLayout(Math.min(dp(540),getResources().getDisplayMetrics().widthPixels-dp(16)), -2);
        // No incoming app, assistant context, query string or intent extras become commands.
        voicePending = this instanceof Voice && state==null && !disabled() && choices.getBoolean("configured",false);
        if (disabled() || !choices.getBoolean("configured",false) || wantsSetup(getIntent())) showSetup();
        else input.requestFocus();
    }
    private boolean wantsSetup(Intent i) {
        return Intent.ACTION_VIEW.equals(i.getAction()) && "axiom://setup".equals(i.getDataString());
    }
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        ScreenFrame.stopLive();
        if (disabled() || wantsSetup(i) || !choices.getBoolean("configured",false)) showSetup();
        else if (this instanceof Voice) voicePending=true;
        else input.requestFocus();
    }
    @Override protected void onResume() {
        super.onResume();
        if (accessInfo!=null) refreshAccess();
        if (disabled()) { voicePending=false; showSetup(); return; }
        if (voicePending) {
            voicePending=false;
            if (setup==null || !setup.isShowing()) dictate();
        }
    }
    private boolean unlocked() {
        KeyguardManager km = getSystemService(KeyguardManager.class);
        return km != null && !km.isDeviceLocked() && !km.isKeyguardLocked();
    }
    private void reply(String text) {
        answer.setText(text); answer.scrollTo(0,0);
        answer.setVisibility(text.isEmpty() ? View.GONE : View.VISIBLE);
    }
    private void launch(Intent i) {
        if (!unlocked()) return;
        try { startActivity(i); finish(); }
        catch (ActivityNotFoundException | SecurityException ex) { reply(tr("Unavailable on this device.","Indisponible sur cet appareil.")); }
    }
    private void dictate() {
        if (disabled() || capturing || !unlocked() || chat != null && chat.busy()) return;
        if (!choices.getBoolean("configured",false)) { showSetup(); return; }
        if (speaker != null) speaker.stop();
        Intent speech = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try { startActivityForResult(speech, DICTATE); }
        catch (ActivityNotFoundException | SecurityException ex) { reply(tr("Speech input is unavailable.","La dictée est indisponible.")); }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        if (request==CAPTURE) {
            if (!capturing) return;
            if (result!=RESULT_OK || data==null || !unlocked() || !chatEnabled()) {
                endCapture();
                reply(tr("No screenshot shared.","Aucune capture partagée.")); return;
            }
            if (liveGoal!=null) {
                if (online() && Settings.canDrawOverlays(this) && ScreenFrame.live(this,data,liveGoal)) {
                    capturing=false;
                    liveGoal=null;
                    finish();
                } else {
                    endCapture();
                    reply(tr("Live Guide unavailable. Check your connection and display permission.",
                             "Guide indisponible. Vérifie la connexion et la superposition."));
                }
                return;
            }
            ScreenFrame.start(this,data,frame->{
                endCapture();
                if (frame==null || !unlocked() || !chatEnabled()) {
                    reply(tr("No image available. Nothing was sent.","Capture indisponible. Rien n’a été envoyé.")); return;
                }
                reviewScreen(frame);
            });
            if (capturing) setVisible(false);
            return;
        }
        if (request==SAVE_IMAGE) {
            if (result==RESULT_OK && data!=null && generated!=null && !disabled() && unlocked() &&
                    data.getData()!=null && "content".equals(data.getData().getScheme())) {
                try (java.io.OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")) {
                    if (out==null) throw new java.io.IOException();
                    out.write(generated);
                    reply(tr("Image saved.","Image enregistrée."));
                } catch (Exception ex) { reply(tr("Could not save this image.","Enregistrement impossible.")); }
            }
            return;
        }
        if (disabled()) return;
        if (request != DICTATE || result != RESULT_OK || data == null || !unlocked()) return;
        ArrayList<String> words = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if (words != null && !words.isEmpty()) {
            input.setText(words.get(0)); input.setSelection(input.length()); fromMic = true;
            Command spoken = Command.parse(input.getText().toString());
            if (speaker == null) speaker = new TextToSpeech(this, status -> ready = status == TextToSpeech.SUCCESS);
            if (smart() && online()) {
                if (choices.getBoolean("voiceAI",false)) { send(); return; }
            } else if (spoken.quickVoice(choices.getBoolean("quick",false),choices.getBoolean("apps",false),
                                  choices.getBoolean("mouse",false))) { send(); return; }
            reply(tr("Review, then press ↑ to send.","Vérifie la transcription puis appuie sur ↑ pour envoyer."));
        }
    }
    private void send() {
        String text = input.getText().toString().trim();
        if (disabled() || capturing || !unlocked()) return;
        if (speaker != null) speaker.stop();
        if (chat != null && chat.busy()) { stopChat(); reply(""); return; }
        if (text.isEmpty()) return;
        clearArtwork();
        Command c = Command.parse(text);
        if (c.kind == Command.Kind.SETUP) { showSetup(); return; }
        boolean spoken=fromMic; fromMic=false;
        // Exact pointer controls stay private. All other requests go to the
        // capability-aware model when the user has chosen AI actions.
        if (smart() && online() && c.kind!=Command.Kind.MOUSE && c.kind!=Command.Kind.MOVE &&
                c.kind!=Command.Kind.HIDE_MOUSE && c.kind!=Command.Kind.POINTER_HELP) {
            request("chat",text,spoken,null); return;
        }
        if (c.kind == Command.Kind.POINTER_HELP) {
            reply(tr("The pointer is visual only. Close the pad and tap the screen yourself.",
                    "Le pointeur est uniquement visuel. Ferme le pavé et touche toi-même l’écran."));
            return;
        }
        if (c.kind == Command.Kind.BLOCKED) { reply(tr("No action taken.","Aucune action effectuée.")); return; }
        if (c.kind==Command.Kind.MOUSE || c.kind==Command.Kind.MOVE || c.kind==Command.Kind.HIDE_MOUSE) {
            mouse(c); return;
        }
        boolean app = c.kind == Command.Kind.APP, question = c.kind == Command.Kind.CHAT;
        String permission = app ? "apps" : question ? "chat" : "device";
        if (!choices.getBoolean(permission,false)) {
            showSetup();
            return; // Closing setup never automatically runs pending input.
        }
        if (question && !online()) {
            reply(tr("Offline. Local app, pointer and volume shortcuts still work.",
                     "Hors ligne. Les raccourcis locaux restent disponibles.")); return;
        }
        switch(c.kind) {
            case APP: openApp(c.name); break;
            case HOME: launch(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)); break;
            case WIFI: launch(new Intent(Settings.ACTION_WIFI_SETTINGS)); break;
            case SOUND: launch(new Intent(Settings.ACTION_SOUND_SETTINGS)); break;
            case DISPLAY: launch(new Intent(Settings.ACTION_DISPLAY_SETTINGS)); break;
            case BLUETOOTH: launch(new Intent(Settings.ACTION_BLUETOOTH_SETTINGS)); break;
            case SETTINGS: launch(new Intent(Settings.ACTION_SETTINGS)); break;
            case CHAT: request("chat",text,spoken,null); break;
            default: volume(c);
        }
    }
    private void mouse(Command c) {
        if (!unlocked()) return;
        if (FloatingControl.mouse(c)) finish();
        else showSetup();
    }
    private void volume(Command c) { volume(c.kind,c.level); }
    private void volume(Command.Kind kind,int level) {
        AudioManager audio = getSystemService(AudioManager.class);
        int stream = AudioManager.STREAM_MUSIC;
        if (audio == null || audio.isVolumeFixed()) { reply(tr("Media volume is fixed.","Le volume multimédia est fixe.")); return; }
        try {
            int max = audio.getStreamMaxVolume(stream);
            if (kind == Command.Kind.LEVEL) audio.setStreamVolume(stream, Math.round(max*level/100f), AudioManager.FLAG_SHOW_UI);
            else {
                int direction;
                switch(kind) {
                    case UP: direction=AudioManager.ADJUST_RAISE; break;
                    case DOWN: direction=AudioManager.ADJUST_LOWER; break;
                    case MUTE: direction=AudioManager.ADJUST_MUTE; break;
                    case UNMUTE: direction=AudioManager.ADJUST_UNMUTE; break;
                    default: return;
                }
                audio.adjustStreamVolume(stream, direction, AudioManager.FLAG_SHOW_UI);
            }
            input.setText("");
            reply(tr("Media volume ","Volume multimédia ") + Math.round(100f * audio.getStreamVolume(stream) / Math.max(1,max)) + "%");
        } catch (SecurityException ex) { reply(tr("Volume is managed by Android.","Le volume est géré par Android.")); }
    }
    private void openApp(String name) {
        PackageManager pm = getPackageManager();
        Intent lookup = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        List<ComponentName> matches = new ArrayList<>();
        List<String> names = new ArrayList<>();
        for (ResolveInfo ri : pm.queryIntentActivities(lookup, 0)) {
            ActivityInfo info = ri.activityInfo;
            if (info == null || !info.exported || !info.enabled || getPackageName().equals(info.packageName)) continue;
            String label = ri.loadLabel(pm).toString();
            if (!Command.clean(label).equals(name)) continue;
            ComponentName component = new ComponentName(info.packageName, info.name);
            if (!matches.contains(component)) { matches.add(component); names.add(label+" · "+info.packageName); }
        }
        if (matches.isEmpty() && name.equals("youtube")) {
            launch(new Intent(Intent.ACTION_VIEW,Uri.parse("https://www.youtube.com/")));
            return;
        }
        if (matches.isEmpty()) { reply(tr("No installed app has that name.","Aucune appli installée ne porte ce nom.")); return; }
        if (matches.size() == 1) { launch(Intent.makeMainActivity(matches.get(0)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return; }
        new AlertDialog.Builder(this).setTitle(tr("Choose an app","Choisis une appli"))
            .setItems(names.toArray(new String[0]),(dialog,index) ->
                launch(Intent.makeMainActivity(matches.get(index)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))).show();
    }
    // Resolve only exact launcher labels and only exported SEARCH activities within that app.
    // The model never learns the installed app list or supplies a package, URL or intent.
    private ComponentName searchTarget(String label) {
        PackageManager pm=getPackageManager();
        Intent lookup=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        ComponentName match=null;
        String wanted=Command.clean(label);
        for (ResolveInfo launcher:pm.queryIntentActivities(lookup,0)) {
            ActivityInfo info=launcher.activityInfo;
            if (info==null || !info.exported || !info.enabled || getPackageName().equals(info.packageName)
                || !wanted.equals(Command.clean(launcher.loadLabel(pm).toString()))) continue;
            Intent find=new Intent(Intent.ACTION_SEARCH).setPackage(info.packageName);
            for (ResolveInfo candidate:pm.queryIntentActivities(find,0)) {
                ActivityInfo target=candidate.activityInfo;
                if (target==null || !target.enabled || !target.exported || target.permission!=null ||
                        !info.packageName.equals(target.packageName)) continue;
                ComponentName item=new ComponentName(target.packageName,target.name);
                if (match!=null && !match.equals(item)) return null;
                match=item;
            }
        }
        return match;
    }
    private void playback(String action) {
        int key;
        switch (action) {
            case "play": key=KeyEvent.KEYCODE_MEDIA_PLAY; break;
            case "pause": key=KeyEvent.KEYCODE_MEDIA_PAUSE; break;
            case "next": key=KeyEvent.KEYCODE_MEDIA_NEXT; break;
            case "previous": key=KeyEvent.KEYCODE_MEDIA_PREVIOUS; break;
            default: return;
        }
        try {
            AudioManager audio=getSystemService(AudioManager.class);
            long now=SystemClock.uptimeMillis();
            audio.dispatchMediaKeyEvent(new KeyEvent(now,now,KeyEvent.ACTION_DOWN,key,0));
            audio.dispatchMediaKeyEvent(new KeyEvent(now,SystemClock.uptimeMillis(),KeyEvent.ACTION_UP,key,0));
            reply(tr("Sent to Android. The player decides whether to respond.",
                     "Commande transmise à Android. Le lecteur décide s’il peut la traiter."));
        } catch (RuntimeException ex) { reply(tr("Playback control unavailable.","Commande de lecture indisponible.")); }
    }
    private boolean disabled() { return choices.getBoolean("disabled",false); }
    private boolean chatEnabled() { return !disabled() && choices.getBoolean("chat",false); }
    private boolean smart() { return chatEnabled() && choices.getBoolean("brain",false); }
    private boolean online() { return online(this); }
    static boolean online(Context context) {
        ConnectivityManager manager=context.getSystemService(ConnectivityManager.class);
        NetworkCapabilities caps=manager==null?null:manager.getNetworkCapabilities(manager.getActiveNetwork());
        return caps!=null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
    }
    private List<String> tools() {
        return Suggestion.tools(smart(),choices.getBoolean("apps",false),choices.getBoolean("device",false));
    }
    private void turnOff() {
        choices.edit().putBoolean("restoreFloat",FloatingControl.active()).putBoolean("disabled",true).apply();
        // The preference listener closes any other AXIOM activity, including the mic shortcut.
        if (!isFinishing()) stopAndClose();
    }
    private void stopAndClose() {
        voicePending=false; fromMic=false;
        ScreenFrame.cancel(this);
        ScreenFrame.stopLive();
        FloatingControl.stop(this);
        stopChat(); clearArtwork(); input.setText(""); reply("");
        finish();
    }
    private void livePrompt() { livePrompt(input.getText().toString().trim()); }
    private void livePrompt(String initial) {
        if (!unlocked() || capturing || chat!=null && chat.busy()) return;
        if (!chatEnabled()) { showSetup(); return; }
        if (!online()) { reply(tr("Live Guide needs an internet connection.","Le guide en direct nécessite Internet.")); return; }
        if (!Settings.canDrawOverlays(this)) {
            new AlertDialog.Builder(this).setTitle(tr("Live Guide","Guide en direct"))
                .setMessage(tr("Allow display over apps to see the guide and Stop button. Return and tap Live again.",
                    "Autorise la superposition pour afficher le guide et le bouton Arrêter. Reviens et touche Direct."))
                .setNegativeButton(android.R.string.cancel,null)
                .setPositiveButton(tr("Display settings","Superposition"),(d,w)->displayAccess()).show();
            return;
        }
        if (speaker!=null) speaker.stop();
        EditText goal=new EditText(this);
        goal.setMaxLines(3);
        goal.setHint(tr("What do you want to do?","Que veux-tu faire ?"));
        goal.setFilters(new InputFilter[]{new InputFilter.LengthFilter(400)});
        goal.setText(initial);
        goal.setSelection(goal.length());
        goal.setImeOptions(EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        ScrollView scroll=new ScrollView(this);
        LinearLayout form=new LinearLayout(this);
        form.setOrientation(LinearLayout.VERTICAL);
        form.setPadding(dp(18),0,dp(18),0);
        form.addView(goal);
        form.addView(label(tr("Choose one app if Android offers it. After you tap Start, AXIOM automatically sends your goal and up to 8 changed screenshots to ORIVANE’s online vision model over 90 seconds. No individual previews or audio. A full screen can include notifications and private details. Stop before opening anything sensitive.",
            "Choisis une seule appli si possible. Après Démarrer, AXIOM envoie automatiquement ton objectif et jusqu’à 8 captures différentes au modèle de vision en ligne d’ORIVANE pendant 90 secondes, sans aperçu ni son. L’écran entier peut inclure des notifications et des données privées. Arrête le guide avant d’ouvrir du contenu sensible.")));
        scroll.addView(form);
        AlertDialog confirm=new AlertDialog.Builder(this).setTitle(tr("Live Guide","Guide en direct"))
            .setView(scroll).setNegativeButton(android.R.string.cancel,null)
            .setPositiveButton(tr("Choose screen","Choisir un écran"),null).create();
        review=confirm;
        confirm.setOnDismissListener(d->{ if (review==confirm) review=null; });
        confirm.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        confirm.show();
        Button yes=confirm.getButton(AlertDialog.BUTTON_POSITIVE);
        yes.setFilterTouchesWhenObscured(true);
        yes.setOnClickListener(v->{
            if (confirm!=review || !unlocked() || !chatEnabled() || !online() || !Settings.canDrawOverlays(this)) return;
            String value=goal.getText().toString().trim();
            if (value.isEmpty()) { goal.setError(goal.getHint()); return; }
            confirm.dismiss();
            capture(value);
        });
    }
    private void capture() { capture(null); }
    private void capture(String goal) {
        if (!unlocked() || capturing || chat!=null && chat.busy()) return;
        if (!chatEnabled()) { showSetup(); return; }
        if (speaker!=null) speaker.stop();
        clearArtwork();
        liveGoal=goal;
        capturing=true;
        FloatingControl.suspend(true);
        InputMethodManager keyboard=getSystemService(InputMethodManager.class);
        if (keyboard!=null) keyboard.hideSoftInputFromWindow(input.getWindowToken(),0);
        try {
            startActivityForResult(getSystemService(MediaProjectionManager.class).createScreenCaptureIntent(),CAPTURE);
        } catch (RuntimeException e) {
            endCapture();
            reply(tr("Android screen sharing is unavailable.","Le partage d’écran est indisponible."));
        }
    }
    private void endCapture() {
        liveGoal=null; capturing=false;
        setVisible(true);
        FloatingControl.suspend(false);
    }
    private void reviewScreen(Bitmap frame) {
        LinearLayout group=new LinearLayout(this);
        group.setOrientation(LinearLayout.VERTICAL);
        group.setPadding(dp(16),dp(6),dp(16),dp(6));
        ImageView preview=new ImageView(this);
        preview.setImageBitmap(frame);
        preview.setScaleType(ImageView.ScaleType.FIT_CENTER);
        preview.setContentDescription(tr("Screenshot preview","Aperçu de la capture"));
        group.addView(preview,-1,Math.min(dp(360),getResources().getDisplayMetrics().heightPixels/3));
        group.addView(label(tr("Capture stopped. Check for private details. Send shares only this image and your question with ORIVANE’s online vision model.",
            "Capture terminée. Vérifie les informations privées. Seules cette image et ta question seront envoyées au modèle de vision en ligne d’ORIVANE.")));
        EditText question=new EditText(this);
        question.setText(input.getText().toString());
        question.setHint(tr("What’s on my screen?","Que vois-tu sur mon écran ?"));
        question.setFilters(new InputFilter[]{new InputFilter.LengthFilter(4000)});
        question.setMaxLines(3);
        group.addView(question);
        ScrollView scroll=new ScrollView(this); scroll.addView(group);
        AlertDialog confirm=new AlertDialog.Builder(this).setTitle(tr("Review one screenshot","Vérifier la capture"))
            .setView(scroll).setPositiveButton(tr("Send","Envoyer"),null)
            .setNegativeButton(android.R.string.cancel,null).create();
        review=confirm;
        confirm.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        confirm.setOnDismissListener(d->{preview.setImageDrawable(null);if (review==confirm) review=null;});
        confirm.show();
        Button send=confirm.getButton(AlertDialog.BUTTON_POSITIVE);
        send.setFilterTouchesWhenObscured(true);
        send.setOnClickListener(v->{
            if (!unlocked() || !chatEnabled() || review!=confirm) return;
            String text=question.getText().toString().trim();
            if (text.isEmpty()) text=question.getHint().toString();
            confirm.dismiss();
            input.setText(text);
            String encoded=encode(frame);
            if (encoded==null) {
                reply(tr("Image too large. Nothing sent.","Image trop grande. Rien n’a été envoyé.")); return;
            }
            request("vision",text,false,encoded);
        });
    }
    static String encode(Bitmap frame) {
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        for (int quality:new int[]{86,65,45}) {
            out.reset();
            if (frame.compress(Bitmap.CompressFormat.JPEG,quality,out) && out.size()<=340000)
                return "data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
        }
        return null;
    }
    private void imagePrompt() {
        if (capturing || !unlocked() || chat!=null && chat.busy()) return;
        if (!chatEnabled()) { showSetup(); return; }
        String text=input.getText().toString().trim();
        if (text.isEmpty() || text.length()>500) {
            reply(tr("Describe the image in up to 500 characters, then tap Image.",
                "Décris l’image en 500 caractères maximum puis touche Image.")); return;
        }
        reviewOffer("offer\nimage\n"+text,true);
    }
    private void clearArtwork() {
        artwork.setImageDrawable(null); artwork.setVisibility(View.GONE); generated=null;
    }
    private void displayImage(String data) {
        byte[] bytes=Base64.decode(data,Base64.NO_WRAP);
        BitmapFactory.Options info=new BitmapFactory.Options();
        info.inJustDecodeBounds=true;
        BitmapFactory.decodeByteArray(bytes,0,bytes.length,info);
        if (info.outWidth<=0 || info.outHeight<=0 || (long)info.outWidth*info.outHeight>4194304 ||
                !("image/png".equals(info.outMimeType)||"image/jpeg".equals(info.outMimeType)||"image/webp".equals(info.outMimeType)))
            throw new IllegalArgumentException();
        info.inJustDecodeBounds=false;
        info.inSampleSize=Math.max(1,Math.max(info.outWidth,info.outHeight)/800);
        Bitmap bitmap=BitmapFactory.decodeByteArray(bytes,0,bytes.length,info);
        if (bitmap==null) throw new IllegalArgumentException();
        generated=bytes;
        artwork.setTag(info.outMimeType);
        artwork.setImageBitmap(bitmap); artwork.setVisibility(View.VISIBLE);
        reply(tr("FLUX · Tap the image to save.","FLUX · Touche l’image pour l’enregistrer."));
    }
    private void saveImage() {
        if (generated==null || !unlocked() || disabled()) return;
        String mime=(String)artwork.getTag();
        Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(mime).putExtra(Intent.EXTRA_TITLE,"AXIOM."+mime.substring(6));
        try { startActivityForResult(save,SAVE_IMAGE); }
        catch (RuntimeException e) { reply(tr("Save unavailable.","Enregistrement indisponible.")); }
    }
    private void request(String mode,String text,boolean spoken,String image) {
        if (!chatEnabled() || !unlocked() || capturing || chat!=null && chat.busy()) return;
        if (!online()) { reply(tr("Offline. Nothing sent.","Hors ligne. Rien n’a été envoyé.")); return; }
        if (chat==null) try { chat=new NativeChat(this); }
        catch (RuntimeException ex) { reply(tr("Android WebView is unavailable.","Android WebView est indisponible.")); return; }
        clearArtwork();
        int job=++generation;
        boolean render="image".equals(mode), vision="vision".equals(mode);
        reply(render?tr("Creating with FLUX…","Création avec FLUX…"):vision?tr("Reading this screenshot…","Analyse de la capture…"):tr("Thinking…","Je réfléchis…"));
        input.setEnabled(false); submit.setText("■"); submit.setContentDescription(tr("Stop","Arrêter"));
        List<String> available=vision||render?new ArrayList<>():tools();
        chat.ask(mode,text,choices.getString("tone","playful"),available,image,packet->{
            if (job!=generation || isFinishing() || isDestroyed()) return;
            input.setEnabled(true); submit.setText("↑"); submit.setContentDescription(tr("Send","Envoyer"));
            if (!chatEnabled() || !unlocked()) { stopChat(); reply(""); return; }
            if (packet==null || "quota".equals(packet)) {
                stopChat();
                reply(packet!=null?tr("AI limit reached. Try later.","Limite IA atteinte. Réessaie plus tard."):
                    tr("No result. Your draft is still here.","Aucun résultat. Ton texte a été conservé.")); return;
            }
            if (render) {
                try { displayImage(packet); input.setText(""); }
                catch (RuntimeException ex) { reply(tr("Invalid image.","Image invalide.")); }
                return;
            }
            if (!vision && Suggestion.decode(packet,available)!=null) { reviewOffer(packet,false); return; }
            if (!packet.startsWith("say\n") || packet.length()<5) {
                reply(tr("No valid response. Nothing ran.","Réponse invalide. Aucune action.")); return;
            }
            String value=packet.substring(4);
            input.setText(""); reply(value);
            if (spoken && ready && speaker!=null && hasWindowFocus())
                speaker.speak(value.substring(0,Math.min(value.length(),TextToSpeech.getMaxSpeechInputLength())),
                    TextToSpeech.QUEUE_FLUSH,null,"answer");
        });
    }
    private Suggestion allowedOffer(String packet,boolean imageButton) {
        if (!chatEnabled() || !unlocked()) return null;
        return Suggestion.decode(packet,imageButton?java.util.Collections.singletonList("image"):tools());
    }
    private void reviewOffer(String packet,boolean imageButton) {
        Suggestion offer=allowedOffer(packet,imageButton);
        if (offer==null) { reply(tr("No action available.","Aucune action disponible.")); return; }
        if (speaker!=null) speaker.stop();
        String title, detail=offer.value;
        final ComponentName target="search".equals(offer.tool)?searchTarget(offer.value.substring(0,offer.value.indexOf('|'))):null;
        switch (offer.tool) {
            case "search":
                if (target==null) {
                    reply(tr("No unique search action for this app. No query was sent to an app.",
                        "Aucune recherche compatible unique pour cette appli. Rien ne lui a été envoyé.")); return;
                }
                title=tr("Search inside ","Rechercher dans ")+offer.value.substring(0,offer.value.indexOf('|'));
                detail=offer.value.substring(offer.value.indexOf('|')+1)+"\n\n"+target.getPackageName();
                break;
            case "media":
                title=tr("Control the current media player","Contrôler le lecteur actuel");
                if (french) detail=offer.value.equals("previous")?"Précédent":offer.value.equals("next")?"Suivant":
                    offer.value.equals("pause")?"Pause":"Lecture";
                break;
            case "live": title=tr("Set up Live Guide","Configurer le guide en direct"); break;
            case "app": title=tr("Open installed app","Ouvrir l’appli installée"); break;
            case "roblox": title=tr("Search Roblox games","Chercher des jeux Roblox"); break;
            case "youtube": title=tr("Search YouTube","Chercher sur YouTube"); break;
            case "settings": title=tr("Open Android settings","Ouvrir les paramètres Android"); break;
            case "volume": title=tr("Set media volume (%)","Volume multimédia (%)"); break;
            case "screen": title=tr("Select one screen to review","Choisir un écran à vérifier"); break;
            case "image": title=tr("Generate with FLUX","Créer avec FLUX"); break;
            default: return;
        }
        reply(title);
        AlertDialog confirm=new AlertDialog.Builder(this).setTitle(title).setMessage(detail)
            .setNegativeButton(android.R.string.cancel,null)
            .setPositiveButton(tr("Continue","Continuer"),null).create();
        review=confirm;
        confirm.setOnDismissListener(d->{if (review==confirm) review=null;});
        confirm.show();
        Button yes=confirm.getButton(AlertDialog.BUTTON_POSITIVE);
        yes.setFilterTouchesWhenObscured(true);
        yes.setOnClickListener(v->{
            if (confirm!=review || !confirm.isShowing() || allowedOffer(packet,imageButton)==null) return;
            confirm.dismiss();
            String value=offer.value;
            switch (offer.tool) {
                case "media": playback(value); break;
                case "search":
                    int bar=value.indexOf('|');
                    if (target==null || !target.equals(searchTarget(value.substring(0,bar)))) {
                        reply(tr("The target changed. Search cancelled.","La cible a changé. Recherche annulée.")); return;
                    }
                    launch(new Intent(Intent.ACTION_SEARCH).setComponent(target)
                        .putExtra(SearchManager.QUERY,value.substring(bar+1))); break;
                case "live": livePrompt(value); break;
                case "screen": capture(); break;
                case "image": request("image",value,false,null); break;
                case "app": openApp(Command.clean(value)); break;
                case "volume": volume(Command.Kind.LEVEL,Integer.parseInt(value)); break;
                case "settings":
                    String panel=Settings.ACTION_SETTINGS;
                    if ("home".equals(value)) {
                        launch(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)); break;
                    }
                    if ("wifi".equals(value)) panel=Settings.ACTION_WIFI_SETTINGS;
                    if ("bluetooth".equals(value)) panel=Settings.ACTION_BLUETOOTH_SETTINGS;
                    if ("display".equals(value)) panel=Settings.ACTION_DISPLAY_SETTINGS;
                    if ("sound".equals(value)) panel=Settings.ACTION_SOUND_SETTINGS;
                    launch(new Intent(panel)); break;
                case "roblox":
                case "youtube":
                    boolean game="roblox".equals(offer.tool);
                    Uri base=Uri.parse(game?"https://www.roblox.com/discover/":"https://www.youtube.com/results");
                    Uri url=base.buildUpon().appendQueryParameter(game?"Keyword":"search_query",value).build();
                    launch(new Intent(Intent.ACTION_VIEW,url)); break;
            }
        });
    }
    private void stopChat() {
        generation++;
        if (review!=null) { review.dismiss(); review=null; }
        if (chat != null) { chat.destroy(); chat = null; }
        input.setEnabled(true); submit.setText("↑"); submit.setContentDescription(tr("Send","Envoyer"));
        if (speaker != null) speaker.stop();
    }
    private void toggle(LinearLayout list, String key, String title) {
        CheckBox option = new CheckBox(this);
        option.setText(title); option.setMinHeight(dp(50)); option.setTextSize(15);
        option.setTextColor(WHITE); option.setChecked(choices.getBoolean(key,false));
        option.setFilterTouchesWhenObscured(true);
        if (key.equals("float")) option.setChecked(FloatingControl.active());
        options.put(key,option);
        list.addView(option);
    }
    private void refreshAccess() {
        String on=tr("ready","prêt"), off=tr("off","non autorisé");
        accessInfo.setText(tr("Display over apps · ","Affichage superposé · ")+(Settings.canDrawOverlays(this)?on:off));
    }
    private void saveSetup(AlertDialog modal,RadioGroup tones) {
        if (!unlocked()) return;
        boolean floating=options.get("float").isChecked(), mouse=options.get("mouse").isChecked();
        if (mouse && !floating) {
            options.get("float").requestFocus();
            Toast.makeText(this,tr("Select Floating button for the pointer.","Sélectionne le bouton flottant pour le pointeur."),Toast.LENGTH_LONG).show();
            return;
        }
        if (floating && !Settings.canDrawOverlays(this)) { displayAccess(); return; }
        SharedPreferences.Editor edit=choices.edit().putBoolean("configured",true).putBoolean("disabled",false);
        for (String key : options.keySet()) edit.putBoolean(key,options.get(key).isChecked());
        View radio=tones.findViewById(tones.getCheckedRadioButtonId());
        if (radio!=null) edit.putString("tone",(String)radio.getTag());
        edit.apply();
        if (!mouse) FloatingControl.dismissMouse();
        Intent bubble=new Intent(this,FloatingControl.class);
        try {
            if (!floating) FloatingControl.stop(this);
            else if (Build.VERSION.SDK_INT>=26) startForegroundService(bubble);
            else startService(bubble);
        } catch (RuntimeException e) {
            choices.edit().putBoolean("float",false).apply();
            Toast.makeText(this,tr("Could not start the floating button.","Impossible de lancer le bouton flottant."),Toast.LENGTH_LONG).show();
            return;
        }
        modal.dismiss();
        reply(tr("Ready. Tap Mic or hold the floating A to speak.","Prêt. Touche Micro ou maintiens le A flottant pour parler."));
    }
    private void displayAccess() {
        system(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,Uri.parse("package:"+getPackageName())),accessInfo);
    }
    private void showSetup() {
        if (setup != null && setup.isShowing() || !unlocked()) return;
        if (capturing) return;
        stopChat();
        clearArtwork();
        InputMethodManager keyboard = getSystemService(InputMethodManager.class);
        if (keyboard != null) keyboard.hideSoftInputFromWindow(input.getWindowToken(),0);
        ScrollView scroll = new ScrollView(this);
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL); list.setPadding(dp(16),dp(4),dp(16),dp(6)); scroll.addView(list);
        options.clear();
        if (disabled()) list.addView(label(tr("AXIOM is off. Check your choices and tap Enable to restart.",
            "AXIOM est arrêté. Vérifie tes choix et touche Activer pour redémarrer.")));
        list.addView(label(tr("Choose your features and tap OK. The floating button, pointer and Live Guide need display access. You can use AXIOM here or from Quick Settings without it.",
                "Choisis tes options et touche OK. Le bouton flottant, le pointeur et le guide en direct nécessitent la superposition. Tu peux utiliser AXIOM ici ou via les réglages rapides sans cette autorisation.")));
        toggle(list,"float",tr("Floating button on Home and in apps","Bouton flottant sur l’accueil et les applis"));
        if (disabled()) options.get("float").setChecked(choices.getBoolean("restoreFloat",false));
        list.addView(label(tr("Allow display over other apps for AXIOM. Drag A to move, tap to type, hold to speak. Stop it here or from its notification.",
                "Autorise AXIOM à se superposer aux applis. Déplace le A, touche-le pour écrire ou maintiens-le pour parler. Arrête-le ici ou via sa notification.")));
        accessInfo=label(""); refreshAccess(); list.addView(accessInfo);
        String display=tr("Display over other apps","Superposition aux autres applis");
        list.addView(button(display,display,v->displayAccess()));
        toggle(list,"apps",tr("Open installed apps and review searches in supported apps","Ouvrir les applis et vérifier les recherches compatibles"));
        toggle(list,"quick",tr("Run spoken app and pointer commands immediately","Exécuter directement les commandes vocales d’applis et de pointeur"));
        list.addView(label(tr("Say “Hey AXIOM, open YouTube” after starting the mic. Android dictation may use an online service. Other requests stay drafts.",
                "Active le micro et dis « Ouvre YouTube ». La dictée Android peut utiliser Internet. Les autres demandes restent en brouillon.")));
        toggle(list,"mouse",tr("Visual pointer · requires the floating button","Pointeur visuel · nécessite le bouton flottant"));
        if (!options.get("float").isChecked()) options.get("mouse").setChecked(false);
        options.get("mouse").setOnCheckedChangeListener((b,on)->{ if (on) options.get("float").setChecked(true); });
        options.get("float").setOnCheckedChangeListener((b,on)->{ if (!on) options.get("mouse").setChecked(false); });
        list.addView(label(tr("Tap ◎ and slide on the pad to point. Center resets the pointer. Close hides it. Tap the screen yourself. AXIOM cannot click inside other apps.",
                "Touche ◎ et glisse sur le pavé pour viser. Centrer replace le pointeur et Fermer le masque. Touche toi-même l’écran. AXIOM ne peut pas cliquer dans les autres applis.")));
        toggle(list,"device",tr("Playback, media volume, home and settings","Lecture, volume multimédia, accueil et paramètres"));
        toggle(list,"chat",tr("Send questions and recent replies for online chat","Envoyer les questions et réponses récentes pour discuter en ligne"));
        toggle(list,"brain",tr("AI actions · review before opening","Actions IA · vérifier avant d’ouvrir"));
        list.addView(label(tr("Online, AXIOM sends your requests and enabled tool names to ORIVANE. It can suggest apps, searches, playback, settings, images or screen guidance. Your app list stays on this device. Approve each suggestion. Screen always shows a preview before sending.",
                "En ligne, AXIOM envoie tes demandes et les noms des outils activés à ORIVANE. Il peut proposer des applis, des recherches, la lecture, les réglages, des images ou un guide à l’écran. Ta liste d’applis reste ici. Confirme chaque proposition et vérifie la capture avant l’envoi.")));
        list.addView(label(tr("Live is separate. Enter a goal, choose a screen and tap Start to share up to 8 changed images automatically in 90 seconds. Stop from the panel or notification.",
            "Pour le guide en direct, saisis un objectif, choisis un écran et touche Démarrer. Jusqu’à 8 images différentes sont partagées automatiquement en 90 secondes. Arrête le guide via le panneau ou la notification.")));
        toggle(list,"voiceAI",tr("Send dictation to the AI after I use the mic","Envoyer ma dictée à l’IA après utilisation du micro"));
        options.get("brain").setOnCheckedChangeListener((b,on)->{
            if (on) options.get("chat").setChecked(true);
            else options.get("voiceAI").setChecked(false);
        });
        options.get("voiceAI").setOnCheckedChangeListener((b,on)->{ if (on) options.get("brain").setChecked(true); });
        options.get("chat").setOnCheckedChangeListener((b,on)->{ if (!on) options.get("brain").setChecked(false); });
        list.addView(label(tr("Instant local commands apply when AI actions are off or offline. Online voice actions always ask before running.",
                "Les commandes locales immédiates fonctionnent hors ligne ou sans actions IA. Les actions vocales en ligne demandent confirmation.")));
        list.addView(label(tr("Voice and chat style","Style des réponses")));
        RadioGroup tones = new RadioGroup(this);
        tones.setOrientation(RadioGroup.HORIZONTAL);
        String[] ids = {"playful","calm","direct"};
        String[] labels = {tr("Playful","Joueur"),tr("Calm","Calme"),"Direct"};
        for (int n=0;n<ids.length;n++) {
            RadioButton tone = new RadioButton(this);
            tone.setId(View.generateViewId()); tone.setTag(ids[n]); tone.setText(labels[n]);
            tone.setTextColor(WHITE); tone.setMinHeight(dp(48)); tone.setTextSize(14);
            tone.setChecked(ids[n].equals(choices.getString("tone","playful")));
            tones.addView(tone,new RadioGroup.LayoutParams(0,-2,1));
        }
        list.addView(tones);
        list.addView(label(tr("Open AXIOM over another app from Quick Settings. Swipe down to reach the tile.",
            "Ouvre AXIOM par-dessus une appli depuis les réglages rapides. Balaye l’écran vers le bas pour y accéder.")));
        TextView status = label(""); status.setVisibility(View.GONE);
        list.addView(button(tr("Add tile","Ajouter la tuile"),"Quick Settings",v -> addTile(status)));
        list.addView(status);
        list.addView(label(tr("For a system shortcut, you can make AXIOM your digital assistant. This replaces the current assistant until you change it back. Use Android’s assistant gesture or key. In physical keyboard settings, assign a combination to Assistant if your device supports editing it.",
            "Pour un raccourci système, tu peux remplacer ton assistant numérique par AXIOM. Tu peux revenir à l’ancien assistant à tout moment. Utilise le geste ou la touche de l’assistant Android. Dans les réglages du clavier physique, attribue une combinaison à l’assistant si ton appareil le permet.")));
        String assistant = tr("Choose digital assistant","Choisir l’assistant numérique");
        String keys = tr("Physical keyboard shortcuts","Raccourcis du clavier physique");
        list.addView(button(assistant, assistant, v -> assistant(status)));
        list.addView(button(keys, keys, v -> system(new Intent(Settings.ACTION_HARD_KEYBOARD_SETTINGS),status)));
        setup = new AlertDialog.Builder(this).setTitle(tr("Set up AXIOM","Configurer AXIOM")).setView(scroll)
                .setPositiveButton(disabled()?tr("Enable","Activer"):"OK",null).setNegativeButton(android.R.string.cancel,null)
                .setNeutralButton(disabled()?null:tr("Turn off","Arrêter"),(d,i)->turnOff()).create();
        setup.setOnCancelListener(d->{ if (!choices.getBoolean("configured",false)) finish(); });
        setup.setOnDismissListener(d->{ accessInfo=null; options.clear(); if (disabled() || !choices.getBoolean("configured",false)) finish(); });
        setup.show();
        Button approve=setup.getButton(AlertDialog.BUTTON_POSITIVE);
        approve.setFilterTouchesWhenObscured(true);
        approve.setOnClickListener(v -> saveSetup(setup,tones));
    }
    private void feedback(TextView status,String message) {
        if (status==null) { reply(message); return; }
        status.setVisibility(View.VISIBLE); status.setText(message);
    }
    private void addTile(TextView status) {
        String manual = tr("In Quick Settings, tap Edit and add AXIOM.","Dans les réglages rapides, touche Modifier puis ajoute AXIOM.");
        if (Build.VERSION.SDK_INT >= 33) {
            StatusBarManager manager = getSystemService(StatusBarManager.class);
            if (manager != null) try {
                manager.requestAddTileService(new ComponentName(this,AxiomTile.class), "AXIOM",
                    Icon.createWithResource(this,R.drawable.tile),getMainExecutor(),result -> {
                    boolean added = result == StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED ||
                        result == StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED;
                    feedback(status, added ? tr("AXIOM is in Quick Settings.","AXIOM est dans les réglages rapides.") : manual);
                });
                return;
            } catch (RuntimeException ignored) { /* Manufacturer may not expose this request. */ }
        }
        feedback(status,manual);
    }
    private void assistant(TextView status) {
        if (Build.VERSION.SDK_INT >= 29) {
            RoleManager m = getSystemService(RoleManager.class);
            if (m != null && m.isRoleAvailable(RoleManager.ROLE_ASSISTANT) && !m.isRoleHeld(RoleManager.ROLE_ASSISTANT)) {
                system(m.createRequestRoleIntent(RoleManager.ROLE_ASSISTANT),status); return;
            }
        }
        system(new Intent(Settings.ACTION_VOICE_INPUT_SETTINGS),status);
    }
    private void system(Intent i,TextView status) {
        try { startActivityForResult(i,22); }
        catch (ActivityNotFoundException | SecurityException ex) { feedback(status,tr("This shortcut setting is unavailable.","Ce réglage de raccourci est indisponible.")); }
    }
    @Override protected void onPause() {
        if (speaker != null) speaker.stop();
        if (review!=null) { review.dismiss(); review=null; }
        if (chat!=null && chat.busy()) { stopChat(); reply(""); }
        super.onPause();
    }
    @Override protected void onDestroy() {
        choices.unregisterOnSharedPreferenceChangeListener(changes);
        if (capturing) { ScreenFrame.cancel(this); FloatingControl.suspend(false); }
        if (setup != null) setup.dismiss();
        stopChat();
        if (speaker != null) speaker.shutdown();
        super.onDestroy();
    }
}
