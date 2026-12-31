package com.orivane.axiom;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.app.KeyguardManager;
import android.content.Intent;
import android.graphics.Path;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.accessibility.AccessibilityEvent;

// Runs in the UI process. No IPC entry point, remote coordinates or queued gestures.
public final class PointerTap extends AccessibilityService {
    private static PointerTap current;
    private boolean tapping;
    @Override protected void onServiceConnected() { current = this; }
    @Override public void onAccessibilityEvent(AccessibilityEvent ignored) {}
    @Override public void onInterrupt() { FloatingControl.dismissMouse(); }
    @Override public boolean onUnbind(Intent intent) {
        disconnect();
        return super.onUnbind(intent);
    }
    @Override public void onDestroy() { disconnect(); super.onDestroy(); }
    private void disconnect() {
        if (current == this) { current = null; FloatingControl.dismissMouse(); }
    }
    static boolean connected() { return current != null; }
    static void turnOff() { if (current != null) current.disableSelf(); }

    // Only the native Click button calls this. The pointer view supplies its own position.
    static boolean click(android.view.View pointer) {
        PointerTap service = current;
        if (service == null || service.tapping || !pointer.isShown() || !pointer.isAttachedToWindow()
                || !service.getSharedPreferences("controls", MODE_PRIVATE).getBoolean("mouse",false)
                || !Settings.canDrawOverlays(service)
                || service.getSystemService(KeyguardManager.class).isKeyguardLocked()
                || !service.getSystemService(PowerManager.class).isInteractive()) return false;
        int[] point = new int[2];
        pointer.getLocationOnScreen(point);
        Path path = new Path();
        path.moveTo(point[0] + pointer.getWidth()/2f, point[1] + pointer.getHeight()/2f);
        GestureDescription g = new GestureDescription.Builder()
            .addStroke(new GestureDescription.StrokeDescription(path,0,55)).build();
        try {
            service.tapping = service.dispatchGesture(g, new GestureResultCallback() {
                @Override public void onCompleted(GestureDescription ignored) { service.tapping=false; }
                @Override public void onCancelled(GestureDescription ignored) { service.tapping=false; }
            }, null);
            return service.tapping;
        } catch (RuntimeException denied) { service.tapping=false; return false; }
    }
}
