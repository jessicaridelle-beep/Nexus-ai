package com.orivane.app;
import java.io.*;
import java.nio.charset.StandardCharsets;
public final class MediaPayloadTest {
    static void check(boolean ok) { if (!ok) throw new AssertionError(); }
    static MediaPayload read(byte[] data) throws IOException { return MediaPayload.read(new ByteArrayInputStream(data)); }
    static void reject(byte[] data) {
        try { read(data); throw new AssertionError("Should reject"); } catch (IOException expected) {}
    }
    public static void main(String[] args) throws Exception {
        byte[] gif="GIF89a original bytes".getBytes(StandardCharsets.US_ASCII);
        MediaPayload result=read(gif);
        check(result.mime.equals("image/gif") && java.util.Arrays.equals(result.bytes,gif));
        check(read(new byte[]{(byte)137,80,78,71,13,10,26,10}).mime.equals("image/png"));
        check(read(new byte[]{(byte)255,(byte)216,(byte)255}).mime.equals("image/jpeg"));
        check(read("RIFF1234WEBP".getBytes(StandardCharsets.US_ASCII)).mime.equals("image/webp"));
        reject(new byte[0]); reject("<html>not an image</html>".getBytes(StandardCharsets.US_ASCII));
        byte[] huge=new byte[MediaPayload.MAX_BYTES+1]; System.arraycopy(gif,0,huge,0,gif.length); reject(huge);
        System.out.println("PASS 7 native media validation checks");
    }
}
