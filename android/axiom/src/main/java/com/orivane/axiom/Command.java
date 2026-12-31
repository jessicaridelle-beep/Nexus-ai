package com.orivane.axiom;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Used only for text entered into the native bar. No URI, extras, web or model inputs.
final class Command {
    enum Kind { SETUP, APP, UP, DOWN, MUTE, UNMUTE, LEVEL, WIFI, SOUND, DISPLAY, BLUETOOTH,
                SETTINGS, HOME, BLOCKED, CHAT }
    final Kind kind;
    final String name;
    final int level;
    private static final Pattern OPEN = Pattern.compile("^(?:open|launch|start|ouvre|ouvrir|lance|ouvrir l appli|offne|starte|abre) (.+)$");
    private static final Pattern LEVEL = Pattern.compile("^(?:(?:set|mets?|regle|zet|stelle) )?(?:(?:the|le|het|media) )?(?:volume|lautstarke) (?:to |a |op |auf )?([0-9]{1,3}) *(?:%|percent|pour cent|procent|prozent)?$");

    private Command(Kind kind) { this(kind, "", 0); }
    private Command(Kind kind, String name, int level) { this.kind = kind; this.name = name; this.level = level; }

    static String clean(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "")
            .toLowerCase(Locale.ROOT).replaceAll("['’]", " ").replaceAll("\\s+", " ")
            .trim().replaceAll("[?!. ,]+$", "");
    }
    static Command parse(String raw) {
        String q = clean(raw).replaceFirst("^(?:hey |hi |ok )?axiom[, ]+", "")
            .replaceFirst("^(?:could you|can you|would you|peux[- ]tu|tu peux|kan je|kun je) ", "")
            .replaceFirst("^(?:please|bitte) ", "").replaceFirst("[, ]+(?:please|s il te plait|svp|alsjeblieft|bitte)$", "");
        if (q.matches("setup|configure axiom|configuration|raccourcis|sneltoetsen|einrichtung")) return new Command(Kind.SETUP);
        if (q.matches("volume up|turn (?:the )?volume up|turn up (?:the )?volume|(?:monte|augmente) (?:le )?(?:son|volume)|plus fort|volume omhoog|lauter")) return new Command(Kind.UP);
        if (q.matches("volume down|turn (?:the )?volume down|turn down (?:the )?volume|(?:baisse|diminue) (?:le )?(?:son|volume)|moins fort|volume omlaag|leiser")) return new Command(Kind.DOWN);
        if (q.matches("mute(?: media| volume)?|coupe (?:le )?son|dempen|stumm")) return new Command(Kind.MUTE);
        if (q.matches("unmute(?: media| volume)?|remets? (?:le )?son|dempen opheffen|ton an")) return new Command(Kind.UNMUTE);
        if (q.matches("go home|home screen|ecran d accueil|accueil|startscherm|startbildschirm")) return new Command(Kind.HOME);
        Matcher volume = LEVEL.matcher(q);
        if (volume.matches()) {
            int pct = Integer.parseInt(volume.group(1));
            return pct <= 100 ? new Command(Kind.LEVEL, "", pct) : new Command(Kind.BLOCKED);
        }
        Matcher open = OPEN.matcher(q);
        boolean launching = open.matches();
        String name = launching ? open.group(1).replaceFirst("^(?:the |my |les |le |la |l |de |het |die |das )?", "")
            .replaceFirst("^(?:app|appli|application) ", "").replaceFirst(" app$", "") : q;
        String setting = name.replaceFirst("^(?:parametres |reglages )(?:du |de |d )?", "")
            .replaceFirst(" (?:settings|instellingen|einstellungen)$", "");
        if (setting.matches("(?:turn (?:on|off) |enable |disable |active |desactive )?wi[- ]?fi")) return new Command(Kind.WIFI);
        if (setting.matches("(?:turn (?:on|off) |enable |disable |active |desactive )?bluetooth")) return new Command(Kind.BLUETOOTH);
        if (setting.matches("brightness|display|luminosite|ecran|helderheid|helligkeit")) return new Command(Kind.DISPLAY);
        if (setting.matches("sound|volume|son|geluid|ton")) return new Command(Kind.SOUND);
        if (name.matches("settings|device settings|parametres|reglages|instellingen|einstellungen")) return new Command(Kind.SETTINGS);
        if (launching) {
            if (name.length() > 90 || !name.matches("[\\p{L}\\p{N}][\\p{L}\\p{N} .&+()_-]*")
                || name.matches(".* (?:and|then|et|puis|en dan|und dann) .*")) return new Command(Kind.BLOCKED);
            return new Command(Kind.APP, name, 0);
        }
        return new Command(Kind.CHAT);
    }
}
