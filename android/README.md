# ORIVANE Android

Native Android WebView shell for the existing ORIVANE web app. The native Keyboard GIF field uses Android's content API to advertise GIF, PNG, JPEG and WebP support to Gboard. It reads only the image explicitly selected by the user, checks its signature, and uses a bounded transfer into the existing web attachment preview. It never sends the image automatically and does not require broad storage permissions or a browser flag.

## Build
Requirements: JDK 17, Android SDK 35 + Build Tools 35.0.0, Gradle 8.10.2.
Run `gradle :app:assembleDebug` from this directory. The GitHub Action creates and verifies a debug APK artifact.

## Use
Launch ORIVANE, wait for the page to load, tap **Keyboard GIF** in the native top bar, then choose a GIF in Gboard. Confirm the animated attachment preview and tap Send in the web app. The original GIF bytes are preserved; ORIVANE's existing AI pipeline samples frames. The existing GIF picker is available as a backup.

APK is a development build, not a Play Store release. WebView has separate storage from Chrome, so existing browser login/preferences may not carry over. Actual keyboard support needs validation on a real Android device. External HTTPS links open in the browser. No JavaScript bridge is available to arbitrary webpages.

## AXIOM for Android

AXIOM is a separate companion. Build it with `gradle :axiom:assembleDebug` or get the **AXIOM-Android** artifact from the AXIOM Android workflow. The **ORIVANE Android APK** is the web app wrapper. Its setup link opens the installed companion after a tap. It never passes a command.

1. Open AXIOM. Select **Floating button**, **Open installed apps by name** and, if desired, **Run spoken app and mouse commands immediately**. Allow **Display over other apps** for AXIOM in Android, return and tap **OK**. You can also keep using Quick Settings without a floating button.
2. On Home or over an ordinary app, drag the A to reposition it. Tap for text or hold and release to use Android dictation. Say “Hey AXIOM, open YouTube” or “Ouvre YouTube”. If no matching launcher is installed, this command opens the official YouTube homepage. Without immediate voice actions, review and submit the text first. Dictation uses the system recognizer and may go online.
3. For an optional touchpad, select **Virtual mouse**, enable **AXIOM mouse** in Android Accessibility and confirm with **OK**. Tap **◎**. Slide to aim, or dictate “mouse right 30”. Drag the title to move the pad. Only the **Click** button sends a single tap. Close dismisses the pad. The service subscribes to no accessibility events and does not request window contents.
4. To stop the button, use the notification or clear **Floating button** in setup and tap **OK**. Manage permissions in Android Settings. AXIOM hides on lock. Reopen AXIOM after a reboot or if Android stops the service. Some screens restrict overlays. Respect any device restrictions.

### Physical device checklist

Test refusal and revocation of each permission, lock and unlock, rotation, a move to each edge, and one click on an ordinary calculator key. Verify no click on drag or speech, no microphone activation on open, and no overlay after Stop. Test the launcher with a known installed app and a nonexistent label. Use a phone and tablet with both English and French dictation. CI checks the parser and builds the APK. It does not grant system access.
