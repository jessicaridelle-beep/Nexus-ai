package com.orivane.axiom;

/** All transitions run on the main thread. Times are elapsed realtime, never wall time. */
final class LivePolicy {
    static final int LIMIT=8, DURATION=90_000, ARM_TIMEOUT=30_000, INTERVAL=5_000;
    private long deadline, next;
    private int[] previous;
    private int sent;
    private boolean started, reserved, busy, stopped;

    LivePolicy(long now) { deadline=now+ARM_TIMEOUT; }
    boolean start(long now) {
        if (started || expired(now)) return false;
        started=true;
        deadline=now+DURATION;
        next=now;
        return true;
    }
    boolean expired(long now) { return stopped || now>=deadline; }
    int seconds(long now) { return expired(now)?0:(int)((deadline-now+999)/1000); }
    int count() { return sent; }
    boolean ready(long now) {
        return started && !reserved && !busy && sent<LIMIT && !expired(now) && now>=next;
    }
    // A small RGB grid rejects blank captures and minor movement such as a ticking clock.
    boolean reserve(long now,int[] colors) {
        if (!ready(now) || colors==null || colors.length<100) return false;
        int visible=0, changed=0;
        for (int i=0;i<colors.length;i++) {
            int pixel=colors[i];
            if ((pixel&0xffffff)!=0) visible++;
            if (previous==null || previous.length!=colors.length) { changed++; continue; }
            int old=previous[i];
            int difference=Math.abs((pixel&255)-(old&255))+
                Math.abs(((pixel>>8)&255)-((old>>8)&255))+
                Math.abs(((pixel>>16)&255)-((old>>16)&255));
            if (difference>=60) changed++;
        }
        if (visible*100<colors.length*3 || changed*100<colors.length*3) return false;
        previous=colors.clone();
        reserved=true;
        return true;
    }
    boolean dispatch(long now) {
        if (!reserved || expired(now) || busy || sent>=LIMIT || now<next) return false;
        reserved=false;
        busy=true;
        sent++;
        next=now+INTERVAL;
        return true;
    }
    boolean complete(long now) {
        if (!busy || expired(now)) return false;
        busy=false;
        return true;
    }
    void stop() { stopped=true; previous=null; reserved=false; busy=false; }
}
