# ORIVANE
Your personal AI platform.

[![OpenRepos](https://img.shields.io/endpoint?url=https://openrepos.org/status/orivane.openrepos.org.json&style=flat-square)](https://orivane.openrepos.org/)

## 3D Studio

Open **3D Studio** from the main ORIVANE workspace. In chat, try `3D: Add a purple sphere named Core` or `3D: Move Core to 0, 3, 0`. Approve the proposed changes to apply them together to the editable scene. The command presets and local scene inspection work without a model request. The selected ORIVANE model can propose more complex edits. Sharing the bounded scene summary with the model is optional and disabled by default.

Scene data and recovery are stored on this device. To transfer an existing standalone scene into the integrated editor, save its `.orivane` file and reopen it in the new workspace. The separate video editor and Developer's legacy modeling mode remain available.

The integrated editor bundle is built from the ORIVANE 3D Studio source checkout and the bridge modules here. With the 3D project's dependencies installed, run `node modeling/integration/build.mjs /path/to/orivane-3d-studio`. Run the desktop and touch integration tests with `node scripts/modeling-browser-test.cjs` after installing Playwright and Chromium.
