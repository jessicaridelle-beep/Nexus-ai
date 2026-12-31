package com.orivane.axiom;

import android.app.*;
import android.app.role.RoleManager;
import android.content.*;
import android.content.pm.*;
import android.graphics.Color;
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
import android.webkit.*;
import android.widget.*;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class AxiomActivity extends Activity {
    // Only the non-exported, user-launched shortcut can start dictation on entry.
    public static final class Voice extends AxiomActivity {}
    private boolean voicePending;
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
        choices = getSharedPreferences("controls", MODE_PRIVATE);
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
        line.addView(button("◎",tr("Virtual mouse","Souris virtuelle"),v -> mouse(Command.parse("mouse"))),dp(40),dp(48));
        line.addView(button("⚙",tr("Setup","Configurer"),v -> showSetup()),dp(44),dp(48));
        line.addView(button("×",tr("Close","Fermer"),v -> finish()),dp(42),dp(48));
        answer = label(""); answer.setTextIsSelectable(true); answer.setVisibility(View.GONE);
        answer.setMaxHeight(dp(190)); answer.setVerticalScrollBarEnabled(true);
        answer.setMovementMethod(android.text.method.ScrollingMovementMethod.getInstance());
        answer.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        root.addView(answer);
        setContentView(root);
        w.setLayout(Math.min(dp(540),getResources().getDisplayMetrics().widthPixels-dp(16)), -2);
        // No incoming app, assistant context, query string or intent extras become commands.
        voicePending = this instanceof Voice && state==null && choices.getBoolean("configured",false);
        if (!choices.getBoolean("configured",false) || wantsSetup(getIntent())) showSetup();
        else input.requestFocus();
    }
    private boolean wantsSetup(Intent i) {
        return Intent.ACTION_VIEW.equals(i.getAction()) && "axiom://setup".equals(i.getDataString());
    }
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (wantsSetup(i) || !choices.getBoolean("configured",false)) showSetup();
        else if (this instanceof Voice) voicePending=true;
        else input.requestFocus();
    }
    @Override protected void onResume() {
        super.onResume();
        if (accessInfo!=null) refreshAccess();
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
        if (!unlocked() || chat != null && chat.busy()) return;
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
        if (request != DICTATE || result != RESULT_OK || data == null || !unlocked()) return;
        ArrayList<String> words = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if (words != null && !words.isEmpty()) {
            input.setText(words.get(0)); input.setSelection(input.length()); fromMic = true;
            Command spoken = Command.parse(input.getText().toString());
            if (spoken.quickVoice(choices.getBoolean("quick",false),choices.getBoolean("apps",false),
                                  choices.getBoolean("mouse",false))) { send(); return; }
            reply(tr("Review, then press ↑ to send.","Vérifie la transcription puis appuie sur ↑ pour envoyer."));
            if (speaker == null) speaker = new TextToSpeech(this, status -> ready = status == TextToSpeech.SUCCESS);
        }
    }
    private void send() {
        String text = input.getText().toString().trim();
        if (text.isEmpty() || !unlocked()) return;
        if (speaker != null) speaker.stop();
        if (chat != null && chat.busy()) { stopChat(); reply(""); return; }
        Command c = Command.parse(text);
        if (c.kind == Command.Kind.SETUP) { showSetup(); return; }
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
        boolean spoken = fromMic; fromMic = false;
        switch(c.kind) {
            case APP: openApp(c.name); break;
            case HOME: launch(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)); break;
            case WIFI: launch(new Intent(Settings.ACTION_WIFI_SETTINGS)); break;
            case SOUND: launch(new Intent(Settings.ACTION_SOUND_SETTINGS)); break;
            case DISPLAY: launch(new Intent(Settings.ACTION_DISPLAY_SETTINGS)); break;
            case BLUETOOTH: launch(new Intent(Settings.ACTION_BLUETOOTH_SETTINGS)); break;
            case SETTINGS: launch(new Intent(Settings.ACTION_SETTINGS)); break;
            case CHAT: ask(text,spoken); break;
            default: volume(c);
        }
    }
    private void mouse(Command c) {
        if (!unlocked()) return;
        if (FloatingControl.mouse(c)) finish();
        else showSetup();
    }
    private void volume(Command c) {
        AudioManager audio = getSystemService(AudioManager.class);
        int stream = AudioManager.STREAM_MUSIC;
        if (audio == null || audio.isVolumeFixed()) { reply(tr("Media volume is fixed.","Le volume multimédia est fixe.")); return; }
        try {
            int max = audio.getStreamMaxVolume(stream);
            if (c.kind == Command.Kind.LEVEL) audio.setStreamVolume(stream, Math.round(max*c.level/100f), AudioManager.FLAG_SHOW_UI);
            else {
                int direction;
                switch(c.kind) {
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
    private void ask(String text, boolean spoken) {
        if (chat == null) try { chat = new NativeChat(this); }
        catch (RuntimeException ex) { reply(tr("Android WebView is unavailable.","Android WebView est indisponible.")); return; }
        reply(tr("Thinking…","Je réfléchis…"));
        input.setEnabled(false); submit.setText("■"); submit.setContentDescription(tr("Stop","Arrêter"));
        chat.ask(text,choices.getString("tone","playful"),value -> {
            if (isFinishing() || isDestroyed()) return;
            input.setEnabled(true); submit.setText("↑"); submit.setContentDescription(tr("Send","Envoyer"));
            if (value == null) { stopChat(); reply(tr("Chat unavailable. Your draft is still here.","Chat indisponible. Ton texte a été conservé.")); return; }
            input.setText(""); reply(value);
            if (spoken && ready && speaker != null && unlocked() && hasWindowFocus())
                speaker.speak(value.substring(0, Math.min(value.length(), TextToSpeech.getMaxSpeechInputLength())),
                    TextToSpeech.QUEUE_FLUSH,null,"answer");
        });
    }
    private void stopChat() {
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
        accessInfo.setText(tr("Display over apps · ","Affichage superposé · ")+(Settings.canDrawOverlays(this)?on:off)+
                tr("    Mouse · ","    Souris · ")+(PointerTap.connected()?on:off));
    }
    private void saveSetup(AlertDialog modal,RadioGroup tones) {
        if (!unlocked()) return;
        boolean floating=options.get("float").isChecked(), mouse=options.get("mouse").isChecked();
        if (mouse && !floating) {
            options.get("float").requestFocus();
            Toast.makeText(this,tr("Select Floating button for the mouse.","Sélectionne le bouton flottant pour la souris."),Toast.LENGTH_LONG).show();
            return;
        }
        if (floating && !Settings.canDrawOverlays(this)) { displayAccess(); return; }
        if (mouse && !PointerTap.connected()) { mouseAccess(); return; }
        SharedPreferences.Editor edit=choices.edit().putBoolean("configured",true);
        for (String key : options.keySet()) edit.putBoolean(key,options.get(key).isChecked());
        View radio=tones.findViewById(tones.getCheckedRadioButtonId());
        if (radio!=null) edit.putString("tone",(String)radio.getTag());
        boolean revoke=choices.getBoolean("mouse",false) && !mouse;
        edit.apply();
        if (!mouse) FloatingControl.dismissMouse();
        if (revoke) PointerTap.turnOff();
        Intent bubble=new Intent(this,FloatingControl.class);
        try {
            if (!floating) stopService(bubble);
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
    private void mouseAccess() { system(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS),accessInfo); }
    private void showSetup() {
        if (setup != null && setup.isShowing() || !unlocked()) return;
        stopChat();
        InputMethodManager keyboard = getSystemService(InputMethodManager.class);
        if (keyboard != null) keyboard.hideSoftInputFromWindow(input.getWindowToken(),0);
        ScrollView scroll = new ScrollView(this);
        LinearLayout list = new LinearLayout(this);
        list.setOrientation(LinearLayout.VERTICAL); list.setPadding(dp(16),dp(4),dp(16),dp(6)); scroll.addView(list);
        options.clear();
        list.addView(label(tr("Use AXIOM here or over other apps. Choose what to enable, approve any Android requests, then return and tap OK.",
                "Utilise AXIOM ici ou au-dessus des applis. Choisis tes options, accepte les demandes Android puis reviens toucher OK.")));
        toggle(list,"float",tr("Floating button on Home and in apps","Bouton flottant sur l’accueil et les applis"));
        list.addView(label(tr("Allow display over other apps for AXIOM. Drag A to move, tap to type, hold to speak. Stop it here or from its notification.",
                "Autorise AXIOM à se superposer aux applis. Déplace le A, touche-le pour écrire ou maintiens-le pour parler. Arrête-le ici ou via sa notification.")));
        accessInfo=label(""); refreshAccess(); list.addView(accessInfo);
        String display=tr("Display over other apps","Superposition aux autres applis");
        list.addView(button(display,display,v->displayAccess()));
        toggle(list,"apps",tr("Open installed apps by name","Ouvrir les applis installées par leur nom"));
        toggle(list,"quick",tr("Run spoken app and mouse commands immediately","Lancer directement les commandes vocales d’applis et de souris"));
        list.addView(label(tr("Say “Hey AXIOM, open YouTube” after starting the mic. Android dictation may use an online service. Other requests stay drafts.",
                "Active le micro et dis « Ouvre YouTube ». La dictée Android peut utiliser Internet. Les autres demandes restent en brouillon.")));
        toggle(list,"mouse",tr("Virtual mouse · requires the floating button","Souris virtuelle · nécessite le bouton flottant"));
        options.get("mouse").setOnCheckedChangeListener((b,on)->{ if (on) options.get("float").setChecked(true); });
        options.get("float").setOnCheckedChangeListener((b,on)->{ if (!on) options.get("mouse").setChecked(false); });
        list.addView(label(tr("Optional. In Accessibility select AXIOM mouse. Android can then send taps. AXIOM only sends one when you press Click and never reads the screen. Tap ◎, slide to aim and press Click. Close hides the pad.",
                "Facultatif. Dans Accessibilité, active Souris AXIOM. Seul Clic envoie un appui Android. AXIOM ne lit pas l’écran. Touche ◎, glisse pour viser puis utilise Clic. Fermer masque le pavé.")));
        String pointer=tr("Mouse accessibility settings","Accessibilité de la souris");
        list.addView(button(pointer,pointer,v->mouseAccess()));
        toggle(list,"device",tr("Media volume, home screen and settings","Volume multimédia, accueil et paramètres"));
        toggle(list,"chat",tr("Send questions and recent replies for online chat","Envoyer les questions et réponses récentes pour discuter en ligne"));
        list.addView(label(tr("Personality · GLM-4.7-Flash","Personnalité · GLM-4.7-Flash")));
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
                .setPositiveButton("OK",null).setNegativeButton(android.R.string.cancel,null).create();
        setup.setOnCancelListener(d->{ if (!choices.getBoolean("configured",false)) finish(); });
        setup.setOnDismissListener(d->{ accessInfo=null; options.clear(); if (!choices.getBoolean("configured",false)) finish(); });
        setup.show();
        Button approve=setup.getButton(AlertDialog.BUTTON_POSITIVE);
        approve.setFilterTouchesWhenObscured(true);
        approve.setOnClickListener(v -> saveSetup(setup,tones));
    }
    private void feedback(TextView status,String message) {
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
        super.onPause();
    }
    @Override protected void onDestroy() {
        if (setup != null) setup.dismiss();
        stopChat();
        if (speaker != null) speaker.shutdown();
        super.onDestroy();
    }
}
