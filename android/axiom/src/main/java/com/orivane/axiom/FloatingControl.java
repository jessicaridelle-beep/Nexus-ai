package com.orivane.axiom;

import android.app.*;
import android.content.*;
import android.content.res.Configuration;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.widget.*;
import java.util.Locale;
import static android.view.WindowManager.LayoutParams.*;

public final class FloatingControl extends Service {
    private static final String CHANNEL="floating-control", STOP="com.orivane.axiom.STOP";
    private static FloatingControl running;
    private WindowManager windows;
    private ImageButton icon;
    private LinearLayout pad;
    private View cross;
    private int width,height;
    private boolean registered;
    private static boolean suspended;
    static void suspend(boolean on) {
        suspended=on;
        if (running==null) return;
        if (on) running.hideAll();
        else if (running.available()) running.showButton();
    }
    static void stop(Context context) {
        context.getSharedPreferences("controls",MODE_PRIVATE).edit().putBoolean("float",false).apply();
        if (running!=null) running.shutdown();
        else context.stopService(new Intent(context,FloatingControl.class));
    }
    private final BroadcastReceiver lock = new BroadcastReceiver() {
        @Override public void onReceive(Context c,Intent i) {
            if (Intent.ACTION_SCREEN_OFF.equals(i.getAction())) hideAll();
            else if (available()) showButton();
        }
    };
    public static boolean active() { return running!=null && running.icon!=null; }
    public static void dismissMouse() { if (running!=null) running.hidePad(); }
    public static boolean mouse(Command cmd) {
        if (running==null || !running.available()) return false;
        if (cmd.kind==Command.Kind.HIDE_MOUSE) { running.hidePad(); return true; }
        if (!running.prefs().getBoolean("mouse",false)) return false;
        try {
            running.showPad();
            if (cmd.kind==Command.Kind.MOVE) {
                int n=running.dp(cmd.level);
                running.shift(cmd.name.equals("left")?-n:cmd.name.equals("right")?n:0,
                              cmd.name.equals("up")?-n:cmd.name.equals("down")?n:0);
            }
            return true;
        } catch (RuntimeException e) { running.hidePad(); return false; }
    }
    private SharedPreferences prefs() { return getSharedPreferences("controls",MODE_PRIVATE); }
    private boolean available() {
        return !suspended && !prefs().getBoolean("disabled",false) && Settings.canDrawOverlays(this) && prefs().getBoolean("float",false) &&
            getSystemService(PowerManager.class).isInteractive() &&
            !getSystemService(KeyguardManager.class).isKeyguardLocked();
    }
    private String tr(String en,String fr) {
        return "fr".equals(Locale.getDefault().getLanguage())?fr:en;
    }
    private int dp(int px) { return Math.round(px*getResources().getDisplayMetrics().density); }
    private void note(String text) { Toast.makeText(this,text,Toast.LENGTH_SHORT).show(); }
    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public void onCreate() {
        super.onCreate();
        windows=getSystemService(WindowManager.class);
        IntentFilter filter=new IntentFilter(Intent.ACTION_SCREEN_OFF);
        filter.addAction(Intent.ACTION_USER_PRESENT);
        filter.addAction(Intent.ACTION_SCREEN_ON);
        if (Build.VERSION.SDK_INT>=33) registerReceiver(lock,filter,RECEIVER_NOT_EXPORTED);
        else registerReceiver(lock,filter);
        registered=true;
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId) {
        if (intent!=null && STOP.equals(intent.getAction())) {
            prefs().edit().putBoolean("restoreFloat",true).putBoolean("disabled",true).apply();
            ScreenFrame.stopLive();
            shutdown(); return START_NOT_STICKY;
        }
        if (intent==null || !available()) {
            shutdown(); return START_NOT_STICKY;
        }
        NotificationManager manager=getSystemService(NotificationManager.class);
        Notification.Builder n;
        if (Build.VERSION.SDK_INT>=26) {
            manager.createNotificationChannel(new NotificationChannel(CHANNEL,"AXIOM",NotificationManager.IMPORTANCE_LOW));
            n=new Notification.Builder(this,CHANNEL);
        } else n=new Notification.Builder(this);
        PendingIntent open=PendingIntent.getActivity(this,1,new Intent(this,AxiomActivity.class),PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop=PendingIntent.getService(this,2,new Intent(this,FloatingControl.class).setAction(STOP),PendingIntent.FLAG_IMMUTABLE);
        startForeground(21,n.setSmallIcon(R.drawable.tile).setOngoing(true).setOnlyAlertOnce(true)
            .setContentTitle("AXIOM").setContentIntent(open)
            .setContentText(tr("Floating button active. Hold it to speak.","Bouton flottant actif. Maintenir pour parler."))
            .addAction(new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this,R.drawable.tile),
                 tr("Stop","Arrêter"),stop).build()).build());
        running=this;
        showButton();
        return START_NOT_STICKY;
    }
    private void shutdown() {
        prefs().edit().putBoolean("float",false).apply();
        hideAll();
        if (running==this) running=null;
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }
    @Override public void onDestroy() {
        if (registered) unregisterReceiver(lock);
        hideAll();
        if (running==this) running=null;
        super.onDestroy();
    }
    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        boolean wasOpen=pad!=null;
        hideAll();
        if (available()) {
            showButton();
            if (wasOpen) mouse(Command.parse("mouse"));
        }
    }
    private void dimensions() {
        if (Build.VERSION.SDK_INT>=30) {
            WindowMetrics metrics=windows.getCurrentWindowMetrics();
            Rect r=metrics.getBounds();
            Insets bars=metrics.getWindowInsets().getInsetsIgnoringVisibility(
                    WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            width=r.width()-bars.left-bars.right;
            height=r.height()-bars.top-bars.bottom;
        } else {
            Point size=new Point();
            windows.getDefaultDisplay().getSize(size);
            width=size.x; height=size.y;
        }
    }
    private WindowManager.LayoutParams at(int w,int h,int x,int y) {
        int type=Build.VERSION.SDK_INT>=26 ? TYPE_APPLICATION_OVERLAY : TYPE_PHONE;
        WindowManager.LayoutParams p=new WindowManager.LayoutParams(w,h,type,
            FLAG_NOT_FOCUSABLE | FLAG_NOT_TOUCH_MODAL,PixelFormat.TRANSLUCENT);
        p.gravity=Gravity.TOP|Gravity.LEFT;
        p.x=Command.bound(x,width,w);
        p.y=Command.bound(y,height,h);
        return p;
    }
    private void relocate(View v,int x,int y) {
        if (v==null || !v.isAttachedToWindow()) return;
        WindowManager.LayoutParams p=(WindowManager.LayoutParams)v.getLayoutParams();
        p.x=Command.bound(x,width,p.width);
        p.y=Command.bound(y,height,p.height);
        try { windows.updateViewLayout(v,p); }
        catch (RuntimeException e) { shutdown(); }
    }
    private void remove(View view) {
        if (view!=null && view.isAttachedToWindow()) try { windows.removeViewImmediate(view); }
        catch (IllegalArgumentException alreadyRemoved) { /* permission revoked */ }
    }
    private void hidePad() { remove(cross); remove(pad); cross=null; pad=null; }
    private void hideAll() { hidePad(); remove(icon); icon=null; }

    private void showButton() {
        if (icon!=null || !available()) return;
        dimensions();
        icon=new ImageButton(this);
        icon.setImageResource(R.drawable.axiom);
        icon.setBackgroundColor(Color.TRANSPARENT); icon.setPadding(0,0,0,0);
        icon.setScaleType(ImageView.ScaleType.FIT_CENTER);
        icon.setContentDescription(tr("Open AXIOM. Hold for mic. Drag to move.","Ouvrir AXIOM. Maintenir pour parler. Glisser pour déplacer."));
        icon.setOnClickListener(v -> open(false));
        icon.setOnLongClickListener(v -> { open(true); return true; });
        icon.setOnTouchListener(drag(icon,true));
        int size=dp(50);
        float x=prefs().getFloat("iconX",.97f), y=prefs().getFloat("iconY",.28f);
        try { windows.addView(icon,at(size,size,Math.round((width-size)*x),Math.round((height-size)*y))); }
        catch (RuntimeException e) { note(tr("Check display permission.","Vérifie l’autorisation d’affichage.")); shutdown(); }
    }
    private void open(boolean speak) {
        if (!available()) { hideAll(); return; }
        try {
            startActivity(new Intent(this,speak ? AxiomActivity.Voice.class : AxiomActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP));
        } catch (RuntimeException e) { note(tr("Open AXIOM from Quick Settings.","Ouvre AXIOM depuis les réglages rapides.")); }
    }
    private View.OnTouchListener drag(View target,boolean save) {
        final int slop=ViewConfiguration.get(this).getScaledTouchSlop();
        return new View.OnTouchListener() {
            float x,y;
            int left,top;
            boolean moved;
            @Override public boolean onTouch(View v,MotionEvent e) {
                if (e.getPointerCount()!=1 || e.getActionMasked()==MotionEvent.ACTION_CANCEL) { moved=true; return true; }
                WindowManager.LayoutParams p=(WindowManager.LayoutParams)target.getLayoutParams();
                switch(e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        x=e.getRawX(); y=e.getRawY(); left=p.x; top=p.y; moved=false; break;
                    case MotionEvent.ACTION_MOVE:
                        int dx=Math.round(e.getRawX()-x), dy=Math.round(e.getRawY()-y);
                        if (moved || Math.hypot(dx,dy)>slop) {
                            moved=true; relocate(target,left+dx,top+dy);
                        }
                        break;
                    case MotionEvent.ACTION_UP:
                        if (!moved && save) {
                            if (e.getEventTime()-e.getDownTime()>=ViewConfiguration.getLongPressTimeout()) v.performLongClick();
                            else v.performClick();
                        } else if (save && moved) {
                            prefs().edit().putFloat("iconX",p.x/(float)Math.max(1,width-p.width))
                                .putFloat("iconY",p.y/(float)Math.max(1,height-p.height)).apply();
                        }
                        break;
                }
                return true;
            }
        };
    }
    private GradientDrawable surface(int fill,int edge) {
        GradientDrawable bg=new GradientDrawable(); bg.setColor(fill);
        bg.setCornerRadius(dp(16)); bg.setStroke(dp(1),edge); return bg;
    }
    private void shift(int dx,int dy) {
        if (cross==null) return;
        WindowManager.LayoutParams point=(WindowManager.LayoutParams)cross.getLayoutParams();
        if (cross.isAttachedToWindow()) relocate(cross,point.x+dx,point.y+dy);
        else { point.x=Command.bound(point.x+dx,width,point.width); point.y=Command.bound(point.y+dy,height,point.height); }
    }
    private TextView text(String title) {
        TextView t=new TextView(this); t.setText(title); t.setTextSize(13); t.setGravity(Gravity.CENTER);
        t.setTextColor(0xffc7e5ff); return t;
    }
    private void showPad() {
        if (pad!=null) return;
        dimensions();
        int w=Math.min(width,dp(232)), h=Math.min(height,dp(200)), r=dp(14);
        pad=new LinearLayout(this); pad.setOrientation(LinearLayout.VERTICAL);
        pad.setBackground(surface(0xff101928,0xff446183)); pad.setPadding(dp(6),0,dp(6),dp(6));
        TextView handle=text(tr("⠿   AXIOM   ·   Drag panel","⠿   AXIOM   ·   Déplacer"));
        handle.setOnTouchListener(drag(pad,false)); pad.addView(handle,-1,dp(38));
        TextView surface=text(tr("Slide to aim","Glisse pour viser"));
        surface.setBackground(surface(0xff1b2b42,0xff2e486b));
        surface.setOnTouchListener(new View.OnTouchListener() {
            float x,y;
            @Override public boolean onTouch(View v,MotionEvent e) {
                if (e.getPointerCount()==1 && e.getActionMasked()==MotionEvent.ACTION_MOVE)
                    shift(Math.round((e.getX()-x)*1.8f),Math.round((e.getY()-y)*1.8f));
                x=e.getX(); y=e.getY(); return true;
            }
        });
        pad.addView(surface,new LinearLayout.LayoutParams(-1,0,1));
        LinearLayout row=new LinearLayout(this);
        TextView center=text(tr("Center","Centrer")), close=text(tr("Close","Fermer"));
        center.setTextColor(0xff8fcaff);
        center.setOnClickListener(v -> {
            if (cross!=null && available()) relocate(cross,width/2-r,height/2-r);
        });
        close.setOnClickListener(v -> hidePad());
        row.addView(center,new LinearLayout.LayoutParams(0,-1,1));
        row.addView(close,new LinearLayout.LayoutParams(0,-1,1));
        pad.addView(row,-1,dp(48));
        windows.addView(pad,at(w,h,width-w-dp(12),height-h-dp(16)));
        cross=new View(this) {
            final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
            @Override protected void onDraw(Canvas c) {
                float m=getWidth()/2f;
                paint.setStyle(Paint.Style.STROKE);
                paint.setColor(Color.BLACK); paint.setStrokeWidth(dp(4)); c.drawCircle(m,m,m-dp(3),paint);
                paint.setColor(0xff64cbff); paint.setStrokeWidth(dp(2)); c.drawCircle(m,m,m-dp(3),paint);
                paint.setStyle(Paint.Style.FILL); paint.setColor(Color.WHITE); c.drawCircle(m,m,dp(3),paint);
            }
        };
        WindowManager.LayoutParams point=at(r*2,r*2,width/2-r,height/2-r);
        point.flags|=FLAG_NOT_TOUCHABLE;
        point.alpha=.65f;
        windows.addView(cross,point);
    }
}
