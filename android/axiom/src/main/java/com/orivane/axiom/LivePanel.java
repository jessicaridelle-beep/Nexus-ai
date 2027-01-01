package com.orivane.axiom;

import android.content.Context;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.view.*;
import android.widget.*;
import java.util.Locale;
import static android.view.WindowManager.LayoutParams.*;

/** Small movable guide. It does not take keyboard focus or collect touches outside its bounds. */
final class LivePanel {
    private final Context context;
    private final WindowManager manager;
    private final WindowManager.LayoutParams layout;
    private final LinearLayout panel;
    private final TextView clock, message, start;
    private final boolean french="fr".equals(Locale.getDefault().getLanguage());
    private String tr(String en,String fr) { return french?fr:en; }
    private int dp(int px) { return Math.round(px*context.getResources().getDisplayMetrics().density); }
    private TextView label(int size,int color) {
        TextView t=new TextView(context);
        t.setTextSize(size); t.setTextColor(color); t.setGravity(Gravity.CENTER);
        return t;
    }
    LivePanel(Context context,Runnable begin,Runnable end) {
        this.context=context;
        manager=context.getSystemService(WindowManager.class);
        panel=new LinearLayout(context);
        panel.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg=new GradientDrawable();
        bg.setColor(0xff0e1828); bg.setCornerRadius(dp(18)); bg.setStroke(dp(1),0xff416188);
        panel.setBackground(bg); panel.setPadding(dp(9),0,dp(9),dp(8));
        LinearLayout row=new LinearLayout(context);
        row.setGravity(Gravity.CENTER_VERTICAL);
        panel.addView(row,-1,dp(48));
        clock=label(13,0xff8cdaff);
        clock.setContentDescription(tr("Drag to move Live Guide","Glisse pour déplacer le guide"));
        row.addView(clock,new LinearLayout.LayoutParams(0,-1,1));
        TextView stop=label(15,0xffffb3ac);
        stop.setText(tr("Stop","Arrêter"));
        stop.setOnClickListener(v->end.run());
        row.addView(stop,dp(72),-1);
        message=label(15,Color.WHITE);
        message.setText(tr("Open the app you chose. Start sends changed screens to online vision.",
                           "Ouvre l’appli choisie. Démarrer envoie les écrans modifiés au modèle en ligne."));
        message.setGravity(Gravity.START);
        message.setMaxHeight(dp(104));
        message.setPadding(dp(6),0,dp(6),dp(5));
        message.setMovementMethod(android.text.method.ScrollingMovementMethod.getInstance());
        message.setVerticalScrollBarEnabled(true);
        message.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        panel.addView(message,-1,-2);
        start=label(15,0xffa4d5ff);
        start.setText(tr("Start  ·  90 s  ·  8 images max","Démarrer  ·  90 s  ·  8 images max"));
        start.setFilterTouchesWhenObscured(true);
        start.setOnClickListener(v->{start.setVisibility(View.GONE); begin.run();});
        panel.addView(start,-1,dp(48));
        int type=Build.VERSION.SDK_INT>=26?TYPE_APPLICATION_OVERLAY:TYPE_PHONE;
        layout=new WindowManager.LayoutParams(Math.min(dp(304),context.getResources().getDisplayMetrics().widthPixels-dp(12)),
            WRAP_CONTENT,type,FLAG_NOT_FOCUSABLE | FLAG_NOT_TOUCH_MODAL | FLAG_SECURE,PixelFormat.TRANSLUCENT);
        layout.gravity=Gravity.TOP|Gravity.LEFT;
        layout.x=dp(8); layout.y=dp(28);
        clock.setOnTouchListener(new View.OnTouchListener() {
            int x,y;
            @Override public boolean onTouch(View view,MotionEvent event) {
                if (event.getActionMasked()==MotionEvent.ACTION_DOWN) {
                    x=(int)event.getRawX()-layout.x; y=(int)event.getRawY()-layout.y;
                } else if (event.getActionMasked()==MotionEvent.ACTION_MOVE && event.getPointerCount()==1) {
                    android.util.DisplayMetrics metrics=context.getResources().getDisplayMetrics();
                    layout.x=Command.bound((int)event.getRawX()-x,metrics.widthPixels,panel.getWidth());
                    layout.y=Command.bound((int)event.getRawY()-y,metrics.heightPixels,panel.getHeight());
                    try { manager.updateViewLayout(panel,layout); } catch (RuntimeException ex) { end.run(); }
                }
                return true;
            }
        });
    }
    void show() { manager.addView(panel,layout); }
    boolean visible() {
        return panel.isAttachedToWindow() && panel.isShown() && panel.getWindowVisibility()==View.VISIBLE;
    }
    void clock(int seconds,int sent) {
        clock.setText("⠿  AXIOM  ·  "+seconds+" s  ·  "+sent+"/"+LivePolicy.LIMIT);
    }
    void say(String text) { message.setText(text); message.scrollTo(0,0); }
    void close() {
        try { manager.removeViewImmediate(panel); } catch (IllegalArgumentException alreadyGone) { }
    }
}
