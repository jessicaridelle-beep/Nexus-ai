package com.orivane.axiom;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** A suggestion is untrusted data. The device independently validates every field
 * against current preferences, including again when the user confirms. */
final class Suggestion {
    final String tool, value;
    private Suggestion(String tool, String value) { this.tool=tool; this.value=value; }

    static List<String> tools(boolean brain, boolean apps, boolean device) {
        List<String> out=new ArrayList<>();
        if (!brain) return out;
        out.add("screen");
        out.add("live");
        out.add("image");
        if (apps) out.addAll(Arrays.asList("app","roblox","youtube","search"));
        if (device) out.addAll(Arrays.asList("settings","volume","media"));
        return out;
    }

    private static boolean label(String value) {
        return value.length()<=90 && value.equals(value.trim()) && value.matches("[\\p{L}\\p{N}][\\p{L}\\p{N}\\p{M} .&+()'’_-]*");
    }
    static Suggestion decode(String packet, List<String> allowed) {
        if (packet==null || packet.length()>520 || !packet.startsWith("offer\n")) return null;
        int split=packet.indexOf('\n',6);
        if (split<0) return null;
        String tool=packet.substring(6,split), value=packet.substring(split+1);
        if (!allowed.contains(tool) || !value.equals(value.trim()) ||
                value.matches("(?s).*[\\p{Cc}\\p{Cf}\\p{Zl}\\p{Zp}].*")) return null;
        if (!tool.equals("screen") && value.isEmpty()) return null;
        switch (tool) {
            case "app":
                if (!label(value)) return null;
                break;
            case "live": if (value.length()>400) return null; break;
            case "media": if (!value.matches("play|pause|next|previous")) return null; break;
            case "search":
                int bar=value.indexOf('|');
                if (bar<=0 || bar!=value.lastIndexOf('|') || !label(value.substring(0,bar))) return null;
                String query=value.substring(bar+1);
                if (query.isEmpty() || query.length()>120 || !query.equals(query.trim()) || query.matches(".*[:<>/\\\\].*")) return null;
                break;
            case "volume": if (!value.matches("100|[1-9]?[0-9]")) return null; break;
            case "settings": if (!value.matches("wifi|bluetooth|sound|display|settings|home")) return null; break;
            case "screen": if (!value.isEmpty()) return null; break;
            case "image": if (value.length()>500) return null; break;
            case "youtube":
            case "roblox":
                if (value.length()>120 || value.matches(".*[:<>/\\\\].*")) return null;
                break;
            default: return null;
        }
        return new Suggestion(tool,value);
    }
}
