package com.orivane.app;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

/** Bounded read and signature check: do not trust a keyboard/provider's MIME declaration. */
final class MediaPayload {
    static final int MAX_BYTES = 8 * 1024 * 1024;
    final byte[] bytes;
    final String mime;
    final String name;

    private MediaPayload(byte[] bytes, String mime, String name) {
        this.bytes = bytes; this.mime = mime; this.name = name;
    }

    static MediaPayload read(InputStream in) throws IOException {
        if (in == null) throw new IOException("No image data");
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] chunk = new byte[16384];
        int n;
        while ((n = in.read(chunk)) != -1) {
            if (n > MAX_BYTES - out.size()) throw new IOException("Image exceeds 8 MB");
            out.write(chunk, 0, n);
        }
        byte[] data = out.toByteArray();
        if (matches(data, 0, "GIF87a") || matches(data, 0, "GIF89a")) return new MediaPayload(data, "image/gif", "Gboard.gif");
        if (data.length >= 8 && (data[0] & 255) == 137 && matches(data, 1, "PNG") &&
                data[4] == 13 && data[5] == 10 && data[6] == 26 && data[7] == 10)
            return new MediaPayload(data, "image/png", "Gboard.png");
        if (data.length >= 3 && (data[0] & 255) == 255 && (data[1] & 255) == 216 && (data[2] & 255) == 255)
            return new MediaPayload(data, "image/jpeg", "Gboard.jpg");
        if (matches(data, 0, "RIFF") && matches(data, 8, "WEBP"))
            return new MediaPayload(data, "image/webp", "Gboard.webp");
        throw new IOException("Unsupported image format");
    }

    private static boolean matches(byte[] bytes, int start, String signature) {
        if (bytes.length < start + signature.length()) return false;
        for (int i = 0; i < signature.length(); i++) if ((bytes[start+i] & 255) != signature.charAt(i)) return false;
        return true;
    }
}
