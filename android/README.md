# ORIVANE Android

Native Android WebView shell for the existing ORIVANE web app. The native Keyboard GIF field uses Android's content API to advertise GIF, PNG, JPEG and WebP support to Gboard. It reads only the image explicitly selected by the user, checks its signature, and uses a bounded transfer into the existing web attachment preview. It never sends the image automatically and does not require broad storage permissions or a browser flag.

## Build
Requirements: JDK 17, Android SDK 35 + Build Tools 35.0.0, Gradle 8.10.2.
Run `gradle :app:assembleDebug` from this directory. The GitHub Action creates and verifies a debug APK artifact.

## Use
Launch ORIVANE, wait for the page to load, tap **Keyboard GIF** in the native top bar, then choose a GIF in Gboard. Confirm the animated attachment preview and tap Send in the web app. The original GIF bytes are preserved; ORIVANE's existing AI pipeline samples frames. The existing GIF picker is available as a backup.

APK is a development build, not a Play Store release. WebView has separate storage from Chrome, so existing browser login/preferences may not carry over. Actual keyboard support needs validation on a real Android device. External HTTPS links open in the browser. No JavaScript bridge is available to arbitrary webpages.

## AXIOM for Android

AXIOM is a separate companion. Build it with `gradle :axiom:assembleDebug` or get **AXIOM-Android-1.2.0** from the AXIOM Android workflow. It is a test build. The **ORIVANE Android APK** is the web app wrapper. Its setup link opens the installed companion after a tap. It never passes a command.

Version 1.2.0 removes the Android Accessibility service and the ability to send taps to other apps. Discard older APKs. Keep Play Protect on. If Android blocks the installation, stop and use the Web tab in [ORIVANE](https://jessicaridelle-beep.github.io/Nexus-ai/?axiom=1).

1. Open AXIOM. Select **Floating button**, **Open installed apps by name** and, if desired, **Run spoken app and pointer commands immediately**. Only the floating button and pointer require **Display over other apps**. To use them, grant that permission for AXIOM in Android, return and tap **OK**. You can also use Quick Settings without a floating button.
2. On Home or over an ordinary app, drag the A to reposition it. Tap for text or hold and release to use Android dictation. Say “Hey AXIOM, open YouTube” or “Ouvre YouTube”. If no matching launcher is installed, this command opens the official YouTube homepage. Without immediate voice actions, review and submit the text first. Dictation uses the system recognizer and may go online.
3. For a movable guide, select **Visual pointer** and confirm with **OK**. Tap **◎**, then slide on the pad or dictate “pointer right 30”. Drag the title to move the pad. **Center** resets the pointer. **Close** hides the pad and pointer. Tap the screen yourself to select anything in another app.
4. To stop the button, use the notification or clear **Floating button** in setup and tap **OK**. Manage permissions in Android Settings. AXIOM hides on lock. Reopen AXIOM after a reboot or if Android stops the service. Some screens restrict overlays. Respect any device restrictions.

### Physical device checklist

Test refusal and revocation of each permission, lock and unlock, rotation, a move to each edge, and one click on an ordinary calculator key. Verify no click on drag or speech, no microphone activation on open, and no overlay after Stop. Test the launcher with a known installed app and a nonexistent label. Use a phone and tablet with both English and French dictation. CI checks the parser and builds the APK. It does not grant system access.
