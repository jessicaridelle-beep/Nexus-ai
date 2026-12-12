# ORIVANE Android

Native Android WebView shell for the existing ORIVANE web app. The native Keyboard GIF field uses Android's content API to advertise GIF, PNG, JPEG and WebP support to Gboard. It reads only the image explicitly selected by the user, checks its signature, and uses a bounded transfer into the existing web attachment preview. It never sends the image automatically and does not require broad storage permissions or a browser flag.

## Build
Requirements: JDK 17, Android SDK 35 + Build Tools 35.0.0, Gradle 8.10.2.
Run `gradle :app:assembleDebug` from this directory. The GitHub Action creates and verifies a debug APK artifact.

## Use
Launch ORIVANE, wait for the page to load, tap **Keyboard GIF** in the native top bar, then choose a GIF in Gboard. Confirm the animated attachment preview and tap Send in the web app. The original GIF bytes are preserved; ORIVANE's existing AI pipeline samples frames. The existing GIF picker is available as a backup.

APK is a development build, not a Play Store release. WebView has separate storage from Chrome, so existing browser login/preferences may not carry over. Actual keyboard support needs validation on a real Android device. External HTTPS links open in the browser. No JavaScript bridge is available to arbitrary webpages.
