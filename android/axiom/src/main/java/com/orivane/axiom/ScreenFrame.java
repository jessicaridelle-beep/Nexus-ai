package com.orivane.axiom;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.*;
import android.os.*;
import android.view.WindowManager;
import java.nio.ByteBuffer;
import java.util.function.Consumer;

/** One system-approved frame. No network, files, background restart or saved grants. */
public final class ScreenFrame extends Service {
    private static Session waiting;
    private static int sequence;
    private final Handler main=new Handler(Looper.getMainLooper());
    private Session session;
    private MediaProjection projection;
    private ImageReader reader;
    private VirtualDisplay display;
    private boolean registered;
    private final MediaProjection.Callback revoked=new MediaProjection.Callback() {
        @Override public void onStop() { finish(null); }
    };
    private final BroadcastReceiver locked=new BroadcastReceiver() {
        @Override public void onReceive(Context c,Intent i) { finish(null); }
    };

    // The exported assistant activity never accepts a capture grant as launch data.
    // The grant is handed to this private service in memory and consumed exactly once.
    private static final class Session {
        final Activity owner;
        final Consumer<Bitmap> review;
        final int id=++sequence;
        Intent grant;
        ScreenFrame service;
        Session(Activity owner, Intent grant, Consumer<Bitmap> review) {
            this.owner=owner; this.grant=grant; this.review=review;
        }
    }
    static void start(Activity owner,Intent grant,Consumer<Bitmap> review) {
        if (waiting!=null) { review.accept(null); return; }
        Session next=new Session(owner,grant,review);
        waiting=next;
        Intent start=new Intent(owner,ScreenFrame.class).putExtra("id",next.id);
        try {
            if (Build.VERSION.SDK_INT>=26) owner.startForegroundService(start);
            else owner.startService(start);
        } catch (RuntimeException e) { waiting=null; review.accept(null); }
    }
    static void cancel(Activity owner) {
        if (waiting==null || waiting.owner!=owner) return;
        Session old=waiting;
        waiting=null;
        if (old.service!=null) old.service.finish(null);
    }
    @Override public IBinder onBind(Intent intent) { return null; }
    @Override public int onStartCommand(Intent intent,int flags,int startId) {
        if (waiting==null || intent==null || intent.getIntExtra("id",-1)!=waiting.id || session!=null) {
            if (session==null) stopSelf(startId);
            return START_NOT_STICKY;
        }
        session=waiting;
        session.service=this;
        try {
            Notification.Builder note;
            if (Build.VERSION.SDK_INT>=26) {
                String channel="axiom-snapshot";
                getSystemService(NotificationManager.class).createNotificationChannel(
                    new NotificationChannel(channel,"AXIOM Vision",NotificationManager.IMPORTANCE_LOW));
                note=new Notification.Builder(this,channel);
            } else note=new Notification.Builder(this);
            startForeground(23,note.setSmallIcon(R.drawable.tile).setContentTitle("AXIOM Vision")
                .setContentText("One screenshot · Une capture").setOngoing(true).build());
            if (!unlocked()) throw new IllegalStateException();
            if (Build.VERSION.SDK_INT>=33) registerReceiver(locked,new IntentFilter(Intent.ACTION_SCREEN_OFF),RECEIVER_NOT_EXPORTED);
            else registerReceiver(locked,new IntentFilter(Intent.ACTION_SCREEN_OFF));
            registered=true;
            Intent grant=session.grant;
            session.grant=null;
            projection=getSystemService(MediaProjectionManager.class).getMediaProjection(Activity.RESULT_OK,grant);
            projection.registerCallback(revoked,main);
            // Give the consent dialog, keyboard and AXIOM windows time to leave the screen.
            main.postDelayed(this::open,450);
            main.postDelayed(()->finish(null),9000);
        } catch (RuntimeException e) { finish(null); }
        return START_NOT_STICKY;
    }
    private boolean unlocked() {
        KeyguardManager km=getSystemService(KeyguardManager.class);
        return !km.isKeyguardLocked() && !km.isDeviceLocked() && getSystemService(PowerManager.class).isInteractive();
    }
    @SuppressWarnings("deprecation")
    private void open() {
        if (session==null || !unlocked()) { finish(null); return; }
        try {
            WindowManager wm=session.owner.getWindowManager();
            Point size=new Point();
            if (Build.VERSION.SDK_INT>=30) {
                Rect r=wm.getMaximumWindowMetrics().getBounds();
                size.set(r.width(),r.height());
            } else wm.getDefaultDisplay().getRealSize(size);
            double scale=Math.min(1,1440.0/Math.max(size.x,size.y));
            int w=(int)(size.x*scale), h=(int)(size.y*scale);
            reader=ImageReader.newInstance(w,h,PixelFormat.RGBA_8888,2);
            reader.setOnImageAvailableListener(this::receive,main);
            display=projection.createVirtualDisplay("AXIOM review",w,h,getResources().getConfiguration().densityDpi,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,reader.getSurface(),null,main);
            if (display==null) finish(null);
        } catch (RuntimeException e) { finish(null); }
    }
    private void receive(ImageReader source) {
        if (source!=reader || session==null) return;
        Bitmap frame;
        try (Image image=source.acquireLatestImage()) {
            if (image==null) return;
            Image.Plane plane=image.getPlanes()[0];
            ByteBuffer data=plane.getBuffer();
            int w=image.getWidth(),h=image.getHeight(), stride=plane.getRowStride();
            if (plane.getPixelStride()!=4 || stride<w*4) throw new IllegalStateException();
            // The final row may omit padding. Copy only actual pixels.
            ByteBuffer tight=ByteBuffer.allocate(w*h*4);
            for (int y=0;y<h;y++) {
                data.limit(y*stride+w*4).position(y*stride);
                tight.put(data);
            }
            tight.rewind();
            frame=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);
            frame.copyPixelsFromBuffer(tight);
            boolean visible=false;
            for (int y=0;y<h&&!visible;y+=12) for (int x=0;x<w;x+=12)
                if ((frame.getPixel(x,y)&0xffffff)!=0) { visible=true; break; }
            if (!visible) { frame.recycle(); return; }
        } catch (RuntimeException e) { finish(null); return; }
        finish(frame);
    }
    private void finish(Bitmap result) {
        if (session==null) return;
        Session done=session; session=null;
        main.removeCallbacksAndMessages(null);
        if (registered) { unregisterReceiver(locked); registered=false; }
        if (display!=null) { display.release(); display=null; }
        if (reader!=null) { reader.close(); reader=null; }
        if (projection!=null) {
            projection.unregisterCallback(revoked);
            projection.stop(); projection=null;
        }
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
        if (waiting==done) {
            waiting=null;
            if (!done.owner.isDestroyed() && !done.owner.isFinishing()) done.review.accept(unlocked()?result:null);
        }
    }
    @Override public void onDestroy() { finish(null); super.onDestroy(); }
}
