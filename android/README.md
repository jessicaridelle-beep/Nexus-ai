# ORIVANE Android

Native Android WebView shell for the existing ORIVANE web app. The native Keyboard GIF field uses Android's content API to advertise GIF, PNG, JPEG and WebP support to Gboard. It reads only the image explicitly selected by the user, checks its signature, and uses a bounded transfer into the existing web attachment preview. It never sends the image automatically and does not require broad storage permissions or a browser flag.

## Build
Requirements: JDK 17, Android SDK 35 + Build Tools 35.0.0, Gradle 8.10.2.
Run `gradle :app:assembleDebug` from this directory. The GitHub Action creates and verifies a debug APK artifact.

## Use
Launch ORIVANE, wait for the page to load, tap **Keyboard GIF** in the native top bar, then choose a GIF in Gboard. Confirm the animated attachment preview and tap Send in the web app. The original GIF bytes are preserved; ORIVANE's existing AI pipeline samples frames. The existing GIF picker is available as a backup.

APK is a development build, not a Play Store release. WebView has separate storage from Chrome, so existing browser login/preferences may not carry over. Actual keyboard support needs validation on a real Android device. External HTTPS links open in the browser. No JavaScript bridge is available to arbitrary webpages.

## AXIOM for Android

AXIOM is a separate companion. Build it with `gradle :axiom:assembleDebug` or get **AXIOM-Android-1.3.0** from the AXIOM Android workflow. It is a test build. The **ORIVANE Android APK** is the web app wrapper. Its setup link opens the installed companion after a tap. It never passes a command.

Version 1.3.0 has an **Off** button in the bar. **×** closes the current dialog. **Off** ends the floating service, speech and active requests. It keeps your feature choices. Open AXIOM and tap **Enable** to restart. Keep Play Protect on. If Android blocks the installation, use the [web version](https://jessicaridelle-beep.github.io/Nexus-ai/?axiom=1).

1. Choose **Floating button** if you want AXIOM above other apps. Allow display over other apps, return and tap **OK**. You can also launch from Quick Settings without an overlay. Tap A to type, drag to move or hold and release to dictate. The system speech recognizer may use an online service.
2. Enable **AI actions** for model suggestions. **Open installed apps** adds launcher and search suggestions. **Media volume, home screen and settings** adds those controls. Requests and enabled tool names go to ORIVANE online. The installed app list stays local. Dictation is a draft unless you opt in to voice submission. Check the action and target, then press **Continue** or cancel. A game title opens search results where you choose an experience.
3. **Screen** requests fresh Android sharing permission for one frame. Select a single app if available. Capture stops before review. Check for private details, edit the question and tap **Send** to share with cloud vision. Cancel discards the frame. Screenshots and vision answers stay out of subsequent model requests. Android can block capture of protected content. AXIOM has no Accessibility service, live feed or automatic taps.
4. Type an image description of up to 500 characters, tap **Image**, then confirm the prompt. FLUX receives only that prompt. Tap the result to choose where to save it. Image creation and screen analysis need online chat.
5. Without AI actions or when offline, use direct local shortcuts such as “Open YouTube”, “Ouvre YouTube” and “volume up”. Instant local voice commands are a separate preference. For a visual guide, enable **Visual pointer** with the floating button. Tap **◎** to aim and tap the screen yourself. AXIOM hides on lock.

### Physical device checklist

Test permission refusal and revocation, lock, rotation, offline shortcuts and English and French dictation. Confirm the button disappears after Off and stays off until Enable. Check single-app and full-display capture, cancellation, stopping sharing from Android and protected screens. Verify no upload until Send. Confirm a declined action stays cancelled, a late reply cannot act, and an unavailable launcher gives feedback. CI checks the parser and builds the APK. It does not grant system access.
