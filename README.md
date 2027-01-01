# ORIVANE
Your personal AI platform.

## AXIOM

Tap **AXIOM** at the top of [ORIVANE](https://jessicaridelle-beep.github.io/Nexus-ai/) or [open setup](https://jessicaridelle-beep.github.io/Nexus-ai/?axiom=1). Choose Web, Android or Windows for the instructions. **OK, enable in ORIVANE** saves the web choice on this browser. You can reopen setup to turn it off. A first visit or a link never grants device permissions.

### Web

Tap the floating A to type, drag it to dock it, or use the mic for a conversation. Stop interrupts a reply. Leaving the tab ends voice. The browser may use an online speech service. “Open Forge”, “Show me the mic” and “Draw a cat” operate on this page. “Open YouTube” offers a link by default. Allow direct navigation in the Web tab to open the official YouTube homepage in the current tab on an explicit voice or text command.

AXIOM picks a model automatically for each task. Chat, coding, detailed explanations, screenshots and image generation share the AXIOM name. A short follow-up can continue the previous task. ORIVANE’s main model picker controls its separate chat.

AXIOM sends its recent conversation, the current workspace name and a list of supported actions to the selected chat backend. A model suggestion opens a review button. You can approve a search, open a workspace, highlight a control, toggle the sidebar or model picker, open chat tools or focus the composer. The web bar cannot operate other apps. A Windows draft stays in the AXIOM input until submitted.

Use **+ → Screenshot** to preview a selected image. Sending shares the image and your question with the cloud vision model for that turn. Remove it to cancel. To create artwork, type a description, choose **+ → Image**, review the prompt and choose **Generate image**. Save the result from the preview. Images require Cloudflare or Auto. **+ → Turn off** hides AXIOM until you enable it again.

### Device controls

These are development builds. Sign in to GitHub and extract the ZIP for your device. If a link expires, check the workflow for a fresh build.

- [AXIOM Android 1.4.1 ZIP](https://github.com/jessicaridelle-beep/Nexus-ai/actions/runs/53171799683/artifacts/18414164736) · [Android builds](https://github.com/jessicaridelle-beep/Nexus-ai/actions/workflows/axiom-android.yml). Keep Play Protect on. If the install is blocked, stop and use the Web tab. See the [Android permission and pointer guide](android/README.md#axiom-for-android). The separate ORIVANE wrapper can open the installed companion’s setup.
- [Windows ZIP](https://github.com/jessicaridelle-beep/Nexus-ai/actions/runs/53059152580/artifacts/18368636801) · [Windows builds](https://github.com/jessicaridelle-beep/Nexus-ai/actions/workflows/axiom-windows.yml). Run the EXE, set a shortcut, choose allowed apps, select the floating button, virtual mouse or instant voice launches, then press OK. Right-click A to speak. Try “Hey AXIOM, open YouTube” with YouTube allowed. Use ◎ or “show mouse”, slide on the pad and press Click. Quit from the tray.

**Android test builds use separate signing keys.** Version 1.4.1 requires a fresh install over earlier test builds. You can keep version 1.4.0 for automatic chat routing. Removing the old AXIOM app clears its local settings.

The SHA-256 for `AXIOM-Android-1.4.1.apk` in [build 53171799683](https://github.com/jessicaridelle-beep/Nexus-ai/actions/runs/53171799683) is `f7832f21a14dc319515290aa5a7652c31f4e28075c974a26b7c87aa8a95d70b7`. This identifies the extracted APK for this build only. It does not indicate Play Protect approval.

The microphone is user-activated. There is no background wake-word service. Move the pointer with the pad or a command like “mouse left 40”. Android 1.4.0 adds approved searches in compatible apps and playback controls. **Screen** previews one image. **Live** requests a fresh sharing grant. After you tap **Start**, up to eight changed screenshots and your goal go to online vision over 90 seconds. Choose a single app if available and stop before opening private content. AXIOM uses no Accessibility service. The pointer is a visual guide and you tap the screen yourself. On Windows, press Click on the pad. Device controls depend on the OS and can be unavailable on protected screens.

Run `node --test scripts/axiom.test.mjs` for the web logic. The main Playwright suite exercises first-run consent, narrow headers, both download paths, simulated speech, web navigation and drafts. Use the Android and Windows workflows for native builds. Test voice, pointer alignment, lock, rotation and permission changes on hardware before a release.

## Agent Studio

Open **Workspaces → Agent Studio** or try `/agent a dense night city with 25 residents and three bridges`. **Play city here** embeds the local preview. The standalone editor in [agent/index.html](agent/index.html) also runs without an account. Generation uses seeded rules, three city styles, 3–5 blocks per side, up to three crossings and up to 40 residents. The brief parser recognizes common size, style and population phrases. Use the controls for exact choices.

- **Play** starts the delivery run. Tap streets or numbered stops, use the arrows or WASD, and drag to pan. **People** shows a resident’s schedule and route. Each person follows a computed path and switches to a local walk when cut off.
- **Test lab** checks connected streets, resident schedules, deliveries and legal movement. Close the bridges, replay the failed run and try **Repair route**. A repair adds one crossing only if a fresh test passes. **Undo** restores the previous map. The background suite checks 24 variations, including six closed crossings.
- **Memory** saves up to 24 local projects with settings, notes, 20 history entries and the last walk. Export a project JSON file as a backup. A browser may isolate storage between local files. Project files include the brief and notes. Game and engine exports exclude both.
- **Export** offers a playable offline HTML game, GLB geometry, a test report, a project file and an editor ZIP. Extract the ZIP and review its README before running the Roblox Studio local plugin, Unity Editor menu script or Unreal Editor Python tool on a test scene. The native tools import static geometry. The Unreal Python version creates an uncolored blockout. Use GLB for color. Nothing publishes automatically.

### Model and replay controls

In the embedded editor, Overdrive V3 asks the selected model for architecture, transport and population settings. The scheduler allows up to two concurrent cloud requests. Local models and Gaming mode run serially. You review all five validated settings before building. Canceling, an invalid proposal or a timeout leaves your current build intact. Both the brief and the optional playtest review require separate confirmation. The standalone HTML keeps the local generator and omits the model buttons.

In **AI backend**, detect installed Ollama models first. Optionally select a lighter model for short Fast replies and another for Thinking or Pro. The main and coding model settings remain available. No models are installed automatically. The local stream displays its first token immediately and groups subsequent bursts for up to 16 ms.

**Evolution Lab → Replay routing tests** lets you step through synthetic inputs, find failures and rerun checks. **Vision → Scan recording** marks static views, dark screens and short visual jumps for review. A pause can look like a freeze. Only the optional, confirmed measurement review sends timestamps and counts to the selected model.

### Portable build and checks

Run `node scripts/build-agent-studio.mjs`, then `node scripts/agent-browser.cjs ORIVANE-Agent-Studio.html` with Playwright and Chromium available. Run `node --test scripts/*.test.mjs voice/tests/*.test.mjs` for model, routing and export tests. Native editors are separate integration checks.

[Open ORIVANE](https://jessicaridelle-beep.github.io/Nexus-ai/) · [50-feature guide and PC setup](CONNECT.md) · [Latest diagnostic report](Orivane-report.json)

Use **Workspaces → Chat speed** to set routing, Gaming mode and local model preferences. **Observatory** separates time to first text from total time and shows the latest diagnostics. **Connect** groups public GitHub access, local plugins, model servers, Blender export and permission controls.

[![OpenRepos](https://img.shields.io/endpoint?url=https://openrepos.org/status/orivane.openrepos.org.json&style=flat-square)](https://orivane.openrepos.org/)

## Chess Arena

Send `@Chessy` in chat, choose **Chessy** in the sidebar, or [open the board](chess.html). Tap a piece and a destination, drag a piece, or use the arrow keys and Enter. **New game** lets you choose a side, set one of three computer difficulties, or play with someone on the same device.

**First moves** previews an opening without playing it. **Hint** shows a suggestion from the local opponent. Choose a move in the list to review the position, then use the last arrow to resume. **PGN** copies the whole game and **FEN** copies the position on display.

The tab keeps your current game across reloads when browser storage is available. The speaker and board controls remember sound and theme preferences on this device. The rules, search and effects run locally. After the ORIVANE offline cache finishes installing, Chessy can also play without a connection.

The board uses a local build of [chess.js 1.4.0](https://github.com/jhlywa/chess.js/tree/v1.4.0) under the BSD 2-Clause license included in [chess/rules.js](chess/rules.js). The build omits the unused PGN importer. Run `node --test scripts/chess.test.mjs` for chess checks. The browser suite in `scripts/orivane-browser-tests.mjs` also covers the chat command, sound, touch input and replay.

## Chat tools

Open **Chat tools** in the top bar. On phones, use the speech bubble beside the personality and mode controls. You can also use **Follow-up → Chat tools** on a reply to select its question and answer together. These tools run locally on existing text. You choose whether to send any draft to a model.

| Section | What you can do |
| --- | --- |
| Turns | Rename a chat, check reading time, hide the reply buttons with Focus mode, search just questions or replies, jump to an exchange, star it or attach a note. |
| Remix | Combine up to five turns from different saved chats. Reorder them, quote just the answers or make a separate conversation. The normal history limit of 40 chats applies. The content is text only. |
| Compare | Put two existing answers side by side, highlight added and removed words, see unique numbers and draft a request to resolve disagreements. Highlights compare the first 420 words per side. You can read both full answers. |
| Collect | Browse and filter up to 300 unique links, 150 fenced code blocks and 300 number mentions in the open chat. Copy a result, save code as text or jump to its source. |
| Tasks | Convert short list items into a checklist. Add your own tasks, tick off items, hide completed work, return to a source turn or export Markdown. Each turn can keep up to 30 tasks. |
| Study | Use question-and-answer pairs as flashcards. Reveal, grade, shuffle, repeat misses or export tab-separated cards. The cards use the original replies and can contain errors. |
| Share | Pick turns and speakers. Mask likely phone numbers, emails, web links and words you specify. Review the text for missed details before copying or saving. This creates no public link. |
| Drafts | Park, edit, swap, combine and restore up to 12 pieces of text. Refreshing or closing the tab clears the shelf. |

Highlight a passage to **Quote selection**, **Explain**, **Translate** into the interface language or **Keep clip** in Drafts. To study or share a subset, check turns in Turns or Remix first. Selection and study progress last until you close the tools. Notes and tasks live in local history for the latest 100 messages and may be included in device backups. They stay out of chat requests, remixes and transcript exports.

## Faster chat

- Open **Workspaces → Chat speed** to choose **Auto**, **Brief** or **Detailed** for ordinary Fast requests. Brief gives preference to short answers and limits older context. Explicit requests, special modes and coding tools keep their own instructions.
- In Fast mode, try `15% of 240`, `2 GiB to MiB`, `90 min to hours` or `32 °F to °C`. Tap the result to copy it without sending a message. Reflex can also answer these on the device when you send them. Storage symbols distinguish bytes and binary units. Ambiguous conversions go to the selected model on send.
- Choose **Edit** on a question or **Follow-up → Try again** on an answer. Edit the text and choose **Send as new chat**. The earlier messages go into a new version. **Original chat** reopens the prior conversation. The usual history limits apply on this browser, with up to 40 chats and the latest 100 messages per chat. Attachments are excluded from replays.
- **Follow-up → Continue** prepares a draft. Send it when ready. When continuing a long reply, the model gets its opening and ending within the existing context allowance.
- If a plain text request fails while you're typing another message, open **View failed prompt** to copy the first one without overwriting the new draft. This temporary copy goes away on dismissal, the next send or leaving the chat.
- While streaming text, the renderer updates the current line and reuses finished lines. Run `node --test scripts/chat-boost.test.mjs` to compare work on identical input and check the compact Worker instructions. These checks measure rendering work and request size. Live model speed varies.

## Chat and saved notes

Chat keeps your original wording. Common typos and shorthand can help identify a request or supply spelling hints to the model. For example, `chnage teh setings` offers a button to open Settings. You choose whether to open it. Use `new topic` to leave the previous discussion out of the next request while keeping it in the transcript.

Long-term Memory stores notes separately from the recent chat history setting. Chat selects up to three notes by matching words in the current request. A general request to recall saved notes can return the three newest. Selected notes travel with the message to your chosen AI backend. You can review or remove notes in Long-term Memory.

Fast mode sends shorter instructions for ordinary questions and code snippets. With the default GLM Flash model it also skips the extra reasoning pass. Choose Thinking, Pro or Overdrive for more involved work. The first text appears as soon as the browser receives it. Later updates are grouped by display frame. Open the timing summary under a reply to see when the first text arrived and how many model requests ran.

### Code and progress

Code arrives in a compact card. **Copy** copies the entire block, including hidden lines, indentation and blank lines. While a block is still being written, it copies the text received so far. **Show all** expands long code. Use **Wrap lines** to fit long statements on a phone. Complete project files keep their download buttons.

During a reply, the bar above the composer shows the current operation, elapsed time and incoming line or character count. Tap its speaker or open **+ → Speak progress** to hear short status updates. Text chat starts muted. Live Voice has a separate progress switch that starts on. These updates use browser speech synthesis when supported and never send a second prompt to the model. The spoken phrases describe observed events only.

The Worker reads shared settings on each request while it gathers context. It uses Cloudflare's `waitUntil` to finish aggregate diagnostics in the background. Chat replies are never cached by this optimization.

Run `node --test scripts/chat-intent.test.mjs` from the repository root with Node 22.12 or later. These tests use simulated model and search responses and require no account or network access.

## Workspaces and chat controls

Open **Workspaces** in the sidebar. On a phone, use the menu in the upper left. The plus button next to the prompt holds file, image, GIF keyboard, research, memory, emoji, chart and video tools. To make a local chart, try `/chart Mon=12, Tue=18, Wed=9`. To see a workspace shortcut, try `help me use ORIVANE Forge`.

- **Forge Projects** opens source folders and project exports. It includes a multi-file editor, debugger, local versions and a starter generator for Web, Roblox, Unity and Unreal. Native engine projects need their respective editors.
- **Forge** edits one HTML document. Choose Preview to run it in a sandbox, then save locally or download. Review unfamiliar code before opening an exported file outside the sandbox.
- **Personality Studio** controls the response style and optional short local replies. **DNA** keeps the last twelve settings changes on this device. These versions can include private instructions and custom reply text.
- **Genesis** creates a single-response specialist. Its goal and notes accompany the prompt sent to the chosen model. Its optional text check only looks for the specified phrase.
- **Knowledge Vault** holds local notes. Attach a note explicitly to include it in a request. **Timeline** branches at a previous reply. **Team handoff** shares just the brief, title and feedback through a manually exchanged JSON file.
- **Evolution Lab** checks synthetic requests against local routing rules. Its static read-only observer is `lab.html`. The optional Dream check runs when an enabled tab is idle. No model is trained. These results measure routing and give no score for generated answers.

### Overdrive

Arm one text reply from the composer. The selected limit of 2–16 requests includes the final answer. Each review runs sequentially on the selected backend and can use quota. Earlier reviews are tentative suggestions. Only the final answer can use web research. These roles cannot execute code or independently check external facts. The time limit is a maximum of 2, 10, 30 or 60 minutes. Stop cancels local work and prevents retries. A provider may already have processed a sent request.

The timer measures elapsed time. Expand the summary under the answer to see recorded steps. Private model reasoning is never requested or displayed. Adaptive mode is optional. It can select Thinking for difficult prompts in Fast mode.

### Vision

Choose a local recording. For precise stepping and complete scans, Vision needs browser WebCodecs support and a compatible non-fragmented H.264 MP4 up to 256 MB and 120,000 frames. Other playable recordings use approximate seeking. A sampled scan checks up to 600 moments. Click a spot to follow a small patch by brightness. It may drift. Timeline markers identify brightness changes for review. Attach a still to send it with your next message.

Import SRT or VTT captions, edit individual lines and export a VTT transcript. The optional local transcriber accepts up to five minutes and 64 MB when the browser can decode the audio. It asks before loading the pinned Transformers.js runtime and Whisper Tiny model from external hosts. The worker receives mono audio at 16 kHz. Review generated captions for errors. Local text recognition requires browser support for TextDetector.

### Preview and checks

Run `node scripts/build-workspace-preview.mjs` to build a single offline HTML file from the app. It separates preview storage, blocks model and network requests, and omits the separately hosted apps. Open it in a JavaScript-enabled browser. The full site also requires the matching Worker update for the review and chart behavior.

Run `node --test scripts/*.test.mjs voice/tests/*.test.mjs` and `node scripts/orivane-diagnostics.mjs` from a Git working tree. FFmpeg with libx264 and ffprobe enable the generated MP4 fixture checks. The browser suite in `scripts/orivane-browser-tests.mjs` requires Playwright and Chromium.

## 3D Studio

Open **3D Studio** from the main ORIVANE workspace. In chat, try `3D: Add a purple sphere named Core` or `3D: Move Core to 0, 3, 0`. Approve the proposed changes to apply them together to the editable scene. The command presets and local scene inspection work without a model request. The selected ORIVANE model can propose more complex edits. Sharing the bounded scene summary with the model is optional and disabled by default.

Scene data and recovery are stored on this device. To transfer an existing standalone scene into the integrated editor, save its `.orivane` file and reopen it in the new workspace. The separate video editor and Developer's legacy modeling mode remain available.

The integrated editor bundle is built from the ORIVANE 3D Studio source checkout and the bridge modules here. With the 3D project's dependencies installed, run `node modeling/integration/build.mjs /path/to/orivane-3d-studio`. Run the desktop and touch integration tests with `node scripts/modeling-browser-test.cjs` after installing Playwright and Chromium.

## KIO Voice 2.0

Open **KIO Voice** from the dashboard or visit [the public voice studio](https://jessicaridelle-beep.github.io/Nexus-ai/voice/).
The standalone native KIO project remains private and separate. The public browser edition includes original procedural effects, recording, 28 English neural voices using the Apache-2.0 Kokoro ONNX model (about 100 MB first launch plus runtime), and a device voice playback mode. Neural model files come from Hugging Face and the pinned JS runtime from jsDelivr; text/audio inference is local. The WAV library is session-only. Browser support and first-use download times vary. The optional ORIVANE Live preference is saved on this device.

Use the [browser SDK](https://jessicaridelle-beep.github.io/Nexus-ai/voice/api.html) for local text-to-speech and sound synthesis in other applications. It is not a cloud API, nor a live neural voice changer. Native Android/Windows models and RVC conversion remain separate. Run `node --test voice/tests/*.test.mjs` for audio and protocol regression checks.

## Blender, Forge and code recovery

### Try the 3D Studio bridge

Install Blender 4.3+ and Python 3.10+ on the same computer. Extract the project first. On Windows open **Start-ORIVANE.cmd** or run the following command from the repository root.

```sh
python modeling/blender_bridge.py --studio
```

Keep the terminal open. If the browser does not open automatically, visit [local 3D Studio](http://127.0.0.1:8812/?studio=3d). Select **Blender**, enter the pairing code printed in that terminal and select **Render on PC**. Stop both local services with Ctrl+C. Pass `--blender` with the executable path if discovery fails. The paired process listens on loopback port 8769 and accepts scene data from this local site. Running the helper without `--studio` instead pairs it with the hosted ORIVANE origin.

**Tablet or offline handoff.** Choose **Save scene JSON**, move the file to the PC and run the following from the repository root. The output directory must be new.

```sh
python modeling/blender_bridge.py scene.json --out MyModel
```

The converter snapshots visible geometry at frame zero, with evaluated mesh edits, transforms, vertex UVs, supported material settings and embedded PNG textures. It converts Y-up to Z-up. The GLB contains the meshes. The Blender file adds a fitted camera and three lights. The preview uses a CPU render. The helper also writes review.json with counts and warnings. Check transparent materials and texture tint visually. Animation tracks, the editor’s lighting and the original camera are outside this export. The helper runs a fixed bundled script. It accepts up to 100 objects, 120,000 vertices, 200,000 triangles and 10 MB of JSON.

**Review image in chat** attaches the PNG to an unsent draft. Sending it to a vision-capable model is optional. Request corrections in chat with a separate command such as `3D: Move Core to 0, 3, 0`, approve the edits and render again. Model access depends on the chosen backend. No model is needed to edit, render or export a scene.

### Verify a generated web project

In **Forge Projects**, rescan to find undeclared packages, malformed dependency entries, missing references and incompatible preview sources. **Test phone layout** starts a sandboxed 390 × 740 preview. Look under **Visual debugger** for overflow, missing viewport, controls below 40 pixels and pointer feedback. Tap a control and check its effect. This is a smoke test. A canvas game may need its own control tests. **Add viewport** suggests a single local change for an index.html with a head and no viewport. It asks before applying and stops the preview.

For developer replies, **Overdrive V2** uses sequential review roles. With at least three requests it reserves one within the selected limit for **Phoenix** recovery. Phoenix checks the file list, closed blocks, JSON and supported dependencies before accepting a whole replacement. A failed stream can leave a temporary, inert text download in the chat error. A failed repair of a cut-off block keeps the original incomplete draft. Check recovered files before previewing. No tests are inferred from reviewer text.

Run the checks from the project root with `node --test scripts/*.test.mjs voice/tests/*.test.mjs` and `python scripts/blender_bridge_test.py`. With Playwright and Chromium installed, run `node scripts/modeling-browser-test.cjs` and `node scripts/orivane-browser-tests.mjs` for local browser checks. The model and service responses in those local tests are fixtures.

### Single-file 3D Studio

Use `node scripts/build-blender-preview.mjs` to make **ORIVANE-Studio.html**. Open the generated file in a WebGL 2 browser, then choose **File → Quick commands** to preview local edits or **Export → Blender** to get the scene and PC helper. This offline edition works without a chat service. It supports preset commands, and the paired rendering form stays in the full workspace. Run `node scripts/blender-preview-test.cjs` to check the offline build. The builder checks specific integration points in the bundled editor and will need updating if the editor build renames them.

## Game export and review

Use **Export → Blender & games → Game export** in the standalone editor, or **Blender → Game export** in the full workspace. Select the destination and check the front, side and top silhouettes. Optional corrections affect the exported copy only. A ZIP contains a frame-zero GLB, checks.json and import instructions. Use the existing animated GLB export for keyframes. The Blender helper now also writes an FBX and a transparent preview. It measures the visible pixels and can adjust the camera and render once more.

- Roblox Studio defaults to flat shading and solid colors. Disable that option to retain textures and material values.
- Unity 6 uses a model under Assets/ORIVANE and needs a GLB importer such as Unity glTFast.
- Unreal Engine 5 gets a static mesh file for the Content Browser. Check scale and collisions after importing.

In the full workspace, **Review image in chat** prepares an unsent image and a `/3d review` request. Scene names and transforms are included only if you enable scene summary sharing. Review and apply a proposed change, then render again to check it. Any correction requires your approval. The standalone **File → Quick commands** supports commands such as `Texture Sky with pinstripes`, `Rotate Sky to 0, 90, 0` and `Set Sky roughness to 40%`.

In **Forge Projects**, name one engine in the brief or override the target manually. **Check project** checks source paths and dependencies. **Source ZIP** exports reviewed text files and a static check report. When building from a brief, a missing mobile viewport can be added to the proposal. An optional Phoenix retry can use the brief and generated paths once. The existing editor contents stay local. Review the files before running a preview. No engine is launched by these controls.

### Branch verification

- 143 Node regression tests and 94 code checks passed. The local browser diagnostic suite passed 43 checks with the deployment check skipped. Model replies were fixtures. The 3D browser test also checked the image proposal, permission, and rollback paths at desktop and phone sizes.
- Four Blender bridge tests, seven local connector tests and three remote connector fixture tests passed. Blender 4.3.2 reopened all six game packs from the two offline touch viewports, plus the helper GLB and FBX. Each test asset had five meshes and 3,572 faces. A deliberately off-center visible subject grew from 38% to 81% of frame span after one automatic reframe.
- To repeat the asset tests, set `GAME_OUTPUT` to an empty folder while running `node scripts/blender-preview-test.cjs`. Convert its scene-1120.json with the helper. Run `blender -b --factory-startup --python-exit-code 1 --python scripts/check-game-packs.py -- GAME_OUTPUT_DIRECTORY HELPER_OUTPUT_DIRECTORY`.
- Roblox Studio, Unity, Unreal, physical phone performance, live inference and deployed site behavior require separate testing.
