package com.orivane.axiom;
import static com.orivane.axiom.Command.Kind.*;

public final class CommandTest {
    private static int n;
    private static void is(String input, Command.Kind expected) {
        if (Command.parse(input).kind != expected) throw new AssertionError(input);
        n++;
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
        System.out.println((n+2) + " native command checks passed");
    }
}
