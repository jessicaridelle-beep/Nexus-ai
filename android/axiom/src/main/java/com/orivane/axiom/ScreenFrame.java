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
import android.widget.Toast;
import java.nio.ByteBuffer;
import java.util.Locale;
import java.util.function.Consumer;

/** One fresh Android grant per capture. No files, saved grants or background restart. */
public final class ScreenFrame extends Service {
    private static Session waiting;
    private static int sequence;
    private final Handler main=new Handler(Looper.getMainLooper());
    private Session session;
    private MediaProjection projection;
    private ImageReader reader;
    private VirtualDisplay display;
    private LiveGuide guide;
    private boolean registered;
    private final MediaProjection.Callback revoked=new MediaProjection.Callback() {
        @Override public void onStop() { finish(null); }
        @Override public void onCapturedContentVisibilityChanged(boolean visible) {
            if (guide!=null && !visible) finish(null);
        }
        @Override public void onCapturedContentResize(int width,int height) {
            if (guide!=null && display!=null && width>0 && height>0) configure(width,height);
        }
    };
    private final BroadcastReceiver locked=new BroadcastReceiver() {
        @Override public void onReceive(Context c,Intent i) { finish(null); }
    };

    // The exported assistant activity never accepts a capture grant as launch data.
    // The grant is handed to this private service in memory and consumed exactly once.
    private static final class Session {
        final Activity owner;
        final Consumer<Bitmap> review;
        final String goal;
        final int id=++sequence;
        Intent grant;
        ScreenFrame service;
        Session(Activity owner, Intent grant, Consumer<Bitmap> review,String goal) {
            this.owner=owner; this.grant=grant; this.review=review; this.goal=goal;
        }
    }
    static void start(Activity owner,Intent grant,Consumer<Bitmap> review) {
        if (!enqueue(owner,new Session(owner,grant,review,null))) review.accept(null);
    }
    static boolean live(Activity owner,Intent grant,String goal) {
        // The guide outlives the dialog. Never keep its Activity or a callback into that Activity.
        return enqueue(owner,new Session(null,grant,null,goal));
    }
    private static boolean enqueue(Activity owner,Session next) {
        if (waiting!=null) return false;
        waiting=next;
        Intent start=new Intent(owner,ScreenFrame.class).putExtra("id",next.id);
        try {
            if (Build.VERSION.SDK_INT>=26) owner.startForegroundService(start);
            else owner.startService(start);
            return true;
        } catch (RuntimeException e) { waiting=null; return false; }
    }
    static void cancel(Activity owner) {
        if (waiting==null || waiting.owner!=owner) return;
        Session old=waiting;
        waiting=null;
        if (old.service!=null) old.service.finish(null);
    }
    static void stopLive() {
        if (waiting==null || waiting.goal==null) return;
        if (waiting.service!=null) waiting.service.finish(null);
        else { waiting=null; FloatingControl.suspend(false); }
    }
    private String tr(String en,String fr) { return "fr".equals(Locale.getDefault().getLanguage())?fr:en; }
    @Override public IBinder onBind(Intent intent) { return null; }
    @Override public int onStartCommand(Intent intent,int flags,int startId) {
        if (intent!=null && "end".equals(intent.getAction())) {
            if (session!=null && intent.getIntExtra("id",-1)==session.id) finish(null);
            if (session==null) stopSelf(startId);
            return START_NOT_STICKY;
        }
        if (waiting==null || intent==null || intent.getIntExtra("id",-1)!=waiting.id || session!=null) {
            if (session==null) stopSelf(startId);
            return START_NOT_STICKY;
        }
        session=waiting;
        session.service=this;
        boolean live=session.goal!=null;
        try {
            Notification.Builder note;
            if (Build.VERSION.SDK_INT>=26) {
                String channel="axiom-snapshot";
                getSystemService(NotificationManager.class).createNotificationChannel(
                    new NotificationChannel(channel,"AXIOM Vision",NotificationManager.IMPORTANCE_LOW));
                note=new Notification.Builder(this,channel);
            } else note=new Notification.Builder(this);
            if (live) {
                Intent cancel=new Intent(this,ScreenFrame.class).setAction("end").putExtra("id",session.id);
                PendingIntent stop=PendingIntent.getService(this,session.id,cancel,PendingIntent.FLAG_IMMUTABLE);
                note.addAction(new Notification.Action.Builder(android.graphics.drawable.Icon.createWithResource(this,R.drawable.tile),
                    tr("Stop","Arrêter"),stop).build());
            }
            startForeground(23,note.setSmallIcon(R.drawable.tile).setContentTitle(live?"AXIOM Live":"AXIOM Vision")
                .setContentText(live?tr("Screen sharing · 8 images max","Partage d’écran · 8 images max"):"One screenshot · Une capture")
                .setOngoing(true).build());
            if (!unlocked()) throw new IllegalStateException();
            if (Build.VERSION.SDK_INT>=33) registerReceiver(locked,new IntentFilter(Intent.ACTION_SCREEN_OFF),RECEIVER_NOT_EXPORTED);
            else registerReceiver(locked,new IntentFilter(Intent.ACTION_SCREEN_OFF));
            registered=true;
            Intent grant=session.grant;
            session.grant=null;
            projection=getSystemService(MediaProjectionManager.class).getMediaProjection(Activity.RESULT_OK,grant);
            projection.registerCallback(revoked,main);
            if (live) {
                guide=new LiveGuide(this,session.goal,this::open,()->finish(null),this::releaseCapture);
                guide.show();
            } else {
                // Give consent, keyboard and AXIOM windows time to leave the screen.
                main.postDelayed(this::open,450);
                main.postDelayed(()->finish(null),9000);
            }
        } catch (RuntimeException e) {
            if (live) Toast.makeText(this,tr("Live Guide unavailable.","Guide en direct indisponible."),Toast.LENGTH_SHORT).show();
            finish(null);
        }
        return START_NOT_STICKY;
    }
    boolean unlocked() {
        KeyguardManager km=getSystemService(KeyguardManager.class);
        return !km.isKeyguardLocked() && !km.isDeviceLocked() && getSystemService(PowerManager.class).isInteractive();
    }
    @SuppressWarnings("deprecation")
    private void open() {
        if (session==null || !unlocked()) { finish(null); return; }
        try {
            WindowManager wm=session.owner!=null?session.owner.getWindowManager():getSystemService(WindowManager.class);
            Point size=new Point();
            if (Build.VERSION.SDK_INT>=30) {
                Rect r=wm.getMaximumWindowMetrics().getBounds();
                size.set(r.width(),r.height());
            } else wm.getDefaultDisplay().getRealSize(size);
            configure(size.x,size.y);
        } catch (RuntimeException e) { finish(null); }
    }
    private void configure(int width,int height) {
        try {
            double scale=Math.min(1,(guide==null?1440.0:1024.0)/Math.max(width,height));
            int w=Math.max(1,(int)(width*scale)), h=Math.max(1,(int)(height*scale));
            if (reader!=null && reader.getWidth()==w && reader.getHeight()==h) return;
            int dpi=getResources().getConfiguration().densityDpi;
            ImageReader old=reader;
            reader=ImageReader.newInstance(w,h,PixelFormat.RGBA_8888,guide==null?2:3);
            reader.setOnImageAvailableListener(this::receive,main);
            if (display==null) {
                display=projection.createVirtualDisplay("AXIOM Vision",w,h,dpi,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,reader.getSurface(),null,main);
                if (display==null) finish(null);
            } else {
                // Resize the same display. Android grants are single-use.
                guide.discard();
                try { display.resize(w,h,dpi); display.setSurface(reader.getSurface()); }
                finally { old.close(); }
            }
        } catch (RuntimeException e) { finish(null); }
    }
    private void receive(ImageReader source) {
        if (source!=reader || session==null) return;
        try {
            if (guide!=null) { guide.accept(source.acquireLatestImage()); return; }
            Bitmap frame;
            try (Image image=source.acquireLatestImage()) {
                if (image==null) return;
                frame=bitmap(image);
                boolean visible=false;
                for (int y=0;y<frame.getHeight()&&!visible;y+=12) for (int x=0;x<frame.getWidth();x+=12)
                    if ((frame.getPixel(x,y)&0xffffff)!=0) { visible=true; break; }
                if (!visible) { frame.recycle(); return; }
            }
            finish(frame);
        } catch (RuntimeException e) { finish(null); }
    }
    static Bitmap bitmap(Image image) {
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
        Bitmap frame=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);
        frame.copyPixelsFromBuffer(tight);
        return frame;
    }
    private void releaseCapture() {
        if (display!=null) { display.release(); display=null; }
        if (reader!=null) { reader.close(); reader=null; }
        if (projection!=null) {
            projection.unregisterCallback(revoked);
            projection.stop(); projection=null;
        }
    }
    private void finish(Bitmap result) {
        if (session==null) return;
        Session done=session; session=null;
        main.removeCallbacksAndMessages(null);
        if (registered) { unregisterReceiver(locked); registered=false; }
        if (guide!=null) { guide.close(); guide=null; }
        releaseCapture();
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
        if (waiting==done) {
            waiting=null;
            if (done.goal!=null) FloatingControl.suspend(false);
            else if (!done.owner.isDestroyed() && !done.owner.isFinishing()) done.review.accept(unlocked()?result:null);
        }
    }
    @Override public void onDestroy() { finish(null); super.onDestroy(); }
}
