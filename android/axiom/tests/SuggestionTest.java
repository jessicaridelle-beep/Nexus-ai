package com.orivane.axiom;

import java.util.List;

public final class SuggestionTest {
    private static int n;
    private static void test(boolean expected,String packet,List<String> allowed) {
        if ((Suggestion.decode(packet,allowed)!=null)!=expected) throw new AssertionError("offer "+n);
        n++;
    }
    public static void main(String[] args) {
        List<String> all=Suggestion.tools(true,true,true);
        for (String request:new String[]{"media\nplay","media\npause","media\nnext","media\nprevious",
            "search\nPhotos|Chats blancs","live\nHow can I change the theme?","app\nYouTube","app\nTéléphone","volume\n30","volume\n0","volume\n100",
            "screen\n","settings\nwifi","roblox\nDOORS","youtube\nChess endgames","image\nCat on a planet"}) {
            test(true,"offer\n"+request,all);
            test(false,"offer\n"+request,Suggestion.tools(false,true,true));
        }
        for (String bad:new String[]{"media\nstart","media\nPlay","media\nplay\npause","search\nPhotos|",
              "search\n|hi","search\nPhotos|https://url","search\nPhone|a|more","search\nPhone| hello",
              "search\nPhotos |test","search\nPhotos|a\nb","search\nPhotos|"+"y".repeat(121),
              "live\n","live\n"+"z".repeat(401),"tap\n10 20","open\nsettings","app\n","app\n file","app\nhttps://host",
              "screen\nnow","app\nPhotos\nextra","settings\nfile","app\nA\u202eB","volume\n-1",
              "volume\n101","volume\n1.0","app\nA\tB","youtube\nfile://thing","roblox\nxyz/abc",
              "image\n"+"x".repeat(501),"app\n"+"x".repeat(91),"roblox\n"+"z".repeat(121)}) {
            test(false,"offer\n"+bad,all);
        }
        test(false,"say\noffer\napp\nYouTube",all);
        test(false,"open YouTube",all);
        test(false,"offer\napp\nCamera",Suggestion.tools(true,false,true));
        test(false,"offer\nroblox\nDOORS",Suggestion.tools(true,false,true));
        test(false,"offer\nvolume\n77",Suggestion.tools(true,true,false));
        test(false,"offer\nsettings\nsound",Suggestion.tools(true,true,false));
        test(false,"offer\nmedia\nplay",Suggestion.tools(true,true,false));
        test(false,"offer\nsearch\nPhotos|cats",Suggestion.tools(true,false,true));
        System.out.println(n+" AI suggestion checks passed");
    }
}
