package com.orivane.axiom;
import static com.orivane.axiom.Command.Kind.*;

public final class CommandTest {
    private static int n;
    private static void is(String input, Command.Kind expected) {
        if (Command.parse(input).kind != expected) throw new AssertionError(input);
        n++;
    }
    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("Command check "+n); n++;
    }
    public static void main(String[] args) {
        is("Setup", SETUP);
        is("AXIOM, can you please open Roblox?", APP);
        is("Ouvre l’application Téléphone.", APP);
        if (!Command.parse("Ouvre l’application Téléphone.").name.equals("telephone")) throw new AssertionError();
        is("Open de app Camera", APP);
        is("Öffne Einstellungen", SETTINGS);
        is("Open Wi-Fi settings", WIFI);
        is("Turn on Bluetooth", BLUETOOTH);
        is("Ouvre les paramètres de luminosité", DISPLAY);
        is("Go home", HOME);
        is("Baisse le son", DOWN);
        is("Volume up", UP);
        is("Mute", MUTE);
        is("Unmute", UNMUTE);
        is("Mets le volume à 16 %", LEVEL);
        if (Command.parse("Set volume to 95 percent").level != 95) throw new AssertionError();
        is("Set volume to 150%", BLOCKED);
        is("Open file:///system", BLOCKED);
        is("Open any.app; launch another", BLOCKED);
        is("open photos and share them", BLOCKED);
        is("Don't open photos", CHAT);
        is("How do I open an app?", CHAT);
        is("Something unrelated", CHAT);
        is("Hey AXIOM, open YouTube!", APP);
        is("OK Axiome, ouvre YouTube.", APP);
        is("Okay Axiom open You Tube", APP);
        is("Show the mouse", MOUSE);
        is("Souris à gauche 20", MOVE);
        is("Mouse right 400", MOVE);
        is("Mouse up 0", BLOCKED);
        is("Mouse left 401", BLOCKED);
        is("Close mouse", HIDE_MOUSE);
        is("Show the visual pointer", MOUSE);
        is("Affiche le pointeur", MOUSE);
        is("Move the pointer right 5", MOVE);
        is("Déplace le pointeur à gauche 20", MOVE);
        is("Hide pointer", HIDE_MOUSE);
        is("Ferme le pointeur", HIDE_MOUSE);
        is("click", POINTER_HELP);
        is("Hey AXIOM, mouse click", POINTER_HELP);
        is("Clique", POINTER_HELP);
        check(!Command.parse("click").quickVoice(true,true,true));
        check(!Command.parse("move pointer left").quickVoice(true,true,false));
        is("open YouTube and buy something", BLOCKED);
        Command youtube=Command.parse("Okay AXIOM open You Tube");
        check(youtube.name.equals("youtube"));
        check(youtube.quickVoice(true,true,false));
        check(!youtube.quickVoice(false,true,true));
        check(!youtube.quickVoice(true,false,true));
        check(!Command.parse("hide mouse").quickVoice(true,true,false));
        check(Command.parse("mouse down 30").quickVoice(true,false,true));
        check(Command.parse("souris à droite 5").name.equals("right"));
        check(!Command.parse("Go home").quickVoice(true,true,true));
        check(!Command.parse("what time is it").quickVoice(true,true,true));
        check(!Command.parse("volume up").quickVoice(true,true,true));
        check(Command.bound(-17,300,40)==0);
        check(Command.bound(999,300,40)==260);
        check(Command.bound(15,35,60)==0);
        check(Command.bound(45,300,40)==45);
        System.out.println((n+2) + " native command checks passed");
    }
}
