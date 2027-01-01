# ORIVANE Android

Native Android WebView shell for the existing ORIVANE web app. The native Keyboard GIF field uses Android's content API to advertise GIF, PNG, JPEG and WebP support to Gboard. It reads only the image explicitly selected by the user, checks its signature, and uses a bounded transfer into the existing web attachment preview. It never sends the image automatically and does not require broad storage permissions or a browser flag.

## Build
Requirements: JDK 17, Android SDK 35 + Build Tools 35.0.0, Gradle 8.10.2.
Run `gradle :app:assembleDebug` from this directory. The GitHub Action creates and verifies a debug APK artifact.

## Use
Launch ORIVANE, wait for the page to load, tap **Keyboard GIF** in the native top bar, then choose a GIF in Gboard. Confirm the animated attachment preview and tap Send in the web app. The original GIF bytes are preserved; ORIVANE's existing AI pipeline samples frames. The existing GIF picker is available as a backup.

APK is a development build, not a Play Store release. WebView has separate storage from Chrome, so existing browser login/preferences may not carry over. Actual keyboard support needs validation on a real Android device. External HTTPS links open in the browser. No JavaScript bridge is available to arbitrary webpages.

## AXIOM for Android

AXIOM is a separate companion. Build it with `gradle :axiom:assembleDebug` or get **AXIOM-Android-1.4.1** from the AXIOM Android workflow. It is a test build. The **ORIVANE Android APK** is the web app wrapper. Its setup link opens the installed companion after a tap. It never passes a command.

The 1.4.1 test build has a different signing key from 1.4.0, so it requires a fresh install. Removing AXIOM clears local preferences. Save any settings you want to recreate.

Version 1.4.0 has an **Off** button in the bar. **×** closes the current dialog. **Off** ends the floating service, speech and active requests. It keeps your feature choices. Open AXIOM and tap **Enable** to restart. Keep Play Protect on. If Android blocks the installation, use the [web version](https://jessicaridelle-beep.github.io/Nexus-ai/?axiom=1).

1. Choose **Floating button** if you want AXIOM above other apps. Allow display over other apps, return and tap **OK**. You can also launch from Quick Settings without an overlay. Tap A to type, drag to move or hold and release to dictate. The system speech recognizer may use an online service.
2. Enable **AI actions** for model suggestions. **Open installed apps** adds launcher and search suggestions. For an in-app search, AXIOM matches the app label on this device and looks for a single compatible Android search activity. Confirm the app, package and search text. Ambiguous or unavailable targets cancel the request. **Playback, media volume, home and settings** adds play, pause, next and previous for Android’s current media player alongside the existing controls. The player chooses which commands to handle. Requests and enabled tool names go to ORIVANE online. The installed app list stays local. Dictation is a draft unless you opt in to voice submission. Check the action and target, then press **Continue** or cancel. A game title opens search results where you choose an experience.
3. **Screen** requests fresh Android sharing permission for one frame. Select a single app if available. Capture stops before review. Check for private details, edit the question and tap **Send** to share with cloud vision. Cancel discards the frame. Screenshots and vision answers stay out of subsequent model requests. Android can block capture of protected content. AXIOM has no Accessibility service or automatic taps.
4. For step-by-step help, enable online chat and allow display over other apps. Tap **Live**, enter a goal such as “Help me find the subtitles button”, and choose one app in Android’s sharing dialog if available. Full-screen sharing can include notifications and private details. Open the chosen app and tap **Start** on the floating guide. Drag its heading to move it. Without Start the prompt expires after 30 seconds.
5. After **Start**, the guide sends your goal and up to eight changed images to ORIVANE’s online vision model automatically in 90 seconds. No microphone audio is captured by the guide. There is no individual preview. Use **Screen** if you prefer to check every image. Stop before opening sensitive content. Tap **Stop** on the panel or notification, stop sharing in Android, lock the device or reopen AXIOM to end the guide. Stopping prevents further uploads. It cannot recall requests already sent.
6. Type an image description of up to 500 characters, tap **Image**, then confirm the prompt. AXIOM sends only that prompt for image generation. Tap the result to choose where to save it. Image creation and screen analysis need online chat.
7. Without AI actions or when offline, use direct local shortcuts such as “Open YouTube”, “Ouvre YouTube” and “volume up”. Instant local voice commands are a separate preference. For a visual guide, enable **Visual pointer** with the floating button. Tap **◎** to aim and tap the screen yourself. AXIOM hides on lock.

### Physical device checklist

Test permission refusal and revocation, lock, rotation, offline shortcuts and English and French dictation. Confirm the button disappears after Off and stays off until Enable. Check single-app and full-display capture, cancellation, stopping sharing from Android and protected screens. Verify no screenshot upload until Send in Screen mode or Start in Live. Leave Live idle through both timeouts. Test the Stop controls during upload and after changing apps. Check that unchanged screens do not repeatedly upload, that the eighth upload ends capture and that the guide never presses a button. Confirm playback behavior with and without a player and try a compatible and an unsupported app search. Confirm a declined action stays cancelled, a late reply cannot act, and an unavailable launcher gives feedback. CI checks the parser and builds the APK. It does not grant system access.
