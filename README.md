# ORIVANE
Your personal AI platform.

[![OpenRepos](https://img.shields.io/endpoint?url=https://openrepos.org/status/orivane.openrepos.org.json&style=flat-square)](https://orivane.openrepos.org/)

## 3D Studio

Open **3D Studio** from the main ORIVANE workspace. In chat, try `3D: Add a purple sphere named Core` or `3D: Move Core to 0, 3, 0`. Approve the proposed changes to apply them together to the editable scene. The command presets and local scene inspection work without a model request. The selected ORIVANE model can propose more complex edits. Sharing the bounded scene summary with the model is optional and disabled by default.

Scene data and recovery are stored on this device. To transfer an existing standalone scene into the integrated editor, save its `.orivane` file and reopen it in the new workspace. The separate video editor and Developer's legacy modeling mode remain available.

The integrated editor bundle is built from the ORIVANE 3D Studio source checkout and the bridge modules here. With the 3D project's dependencies installed, run `node modeling/integration/build.mjs /path/to/orivane-3d-studio`. Run the desktop and touch integration tests with `node scripts/modeling-browser-test.cjs` after installing Playwright and Chromium.

## KIO Voice 2.0

Open **KIO Voice** from the dashboard or visit [the public voice studio](https://jessicaridelle-beep.github.io/Nexus-ai/voice/).
The standalone native KIO project remains private and separate. The public browser edition includes original procedural effects, recording, 28 English neural voices using the Apache-2.0 Kokoro ONNX model (about 100 MB first launch plus runtime), and a device voice playback mode. Neural model files come from Hugging Face and the pinned JS runtime from jsDelivr; text/audio inference is local. The WAV library is session-only. Browser support and first-use download times vary. The optional ORIVANE Live preference is saved on this device.

Use the [browser SDK](https://jessicaridelle-beep.github.io/Nexus-ai/voice/api.html) for local text-to-speech and sound synthesis in other applications. It is not a cloud API, nor a live neural voice changer. Native Android/Windows models and RVC conversion remain separate. Run `node --test voice/tests/*.test.mjs` for audio and protocol regression checks.
