package com.orivane.axiom;

import java.util.Arrays;

public final class LivePolicyTest {
    private static int n;
    private static void check(boolean value) {
        if (!value) throw new AssertionError("Live check "+(n+1));
        n++;
    }
    private static int[] grid(int color) {
        int[] pixels=new int[1280];
        Arrays.fill(pixels,color);
        return pixels;
    }
    public static void main(String[] args) {
        final int[] dark=grid(0x17192a), bright=grid(0xbcdcef);
        LivePolicy idle=new LivePolicy(100);
        check(!idle.reserve(110,dark));
        check(!idle.dispatch(115));
        check(idle.seconds(100)==30);
        check(!idle.start(30_100));
        check(idle.expired(30_100));
        LivePolicy guide=new LivePolicy(1000);
        check(guide.start(2000));
        check(!guide.start(3000));
        check(guide.seconds(3000)==89);
        check(!guide.reserve(3000,grid(0)));
        int[] sparse=grid(0);
        Arrays.fill(sparse,0,20,0xffffff);
        check(!guide.reserve(3000,sparse));
        check(guide.reserve(3000,dark));
        check(!guide.complete(3010));
        check(!guide.reserve(3040,bright));
        check(guide.dispatch(3100));
        check(!guide.dispatch(3101));
        check(!guide.reserve(8100,bright));
        check(guide.complete(8101));
        check(!guide.complete(8102));
        check(!guide.reserve(8103,dark));
        check(!guide.reserve(8104,grid(0x181a2b)));
        int[] minor=dark.clone();
        Arrays.fill(minor,0,15,0xfefefe);
        check(!guide.reserve(8105,minor));
        check(guide.reserve(8106,bright));
        check(guide.dispatch(8120));
        check(guide.complete(8140));
        check(!guide.reserve(13_119,dark));
        for (int i=2;i<8;i++) {
            int t=13120+(i-2)*5000;
            check(guide.reserve(t,i%2==0?dark:bright));
            check(guide.dispatch(t));
            check(guide.complete(t+4000));
        }
        check(guide.count()==8);
        check(!guide.reserve(48_000,dark));
        check(!guide.ready(50_000));
        check(guide.seconds(92_000)==0);
        LivePolicy deadline=new LivePolicy(0);
        check(deadline.start(0));
        check(deadline.reserve(89_999,dark));
        check(!deadline.dispatch(90_000));
        for (int state=0;state<4;state++) {
            LivePolicy cancel=new LivePolicy(0);
            if (state>0) check(cancel.start(1));
            if (state>1) check(cancel.reserve(2,dark));
            if (state>2) check(cancel.dispatch(3));
            cancel.stop();
            check(!cancel.start(4));
            check(!cancel.reserve(5,bright));
            check(!cancel.dispatch(6));
            check(!cancel.complete(7));
        }
        System.out.println(n+" Live Guide checks passed");
    }
}
