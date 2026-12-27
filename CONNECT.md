# ORIVANE feature guide

[Open ORIVANE](https://jessicaridelle-beep.github.io/Nexus-ai/) and choose **Workspaces** in the sidebar. On a phone, open the menu first. The search box filters by feature name or description.

## Try it in two minutes

1. In a new Fast chat with Normal personality, ask “What is 17 times 6?” Open the timing summary to see how many model requests ran.
2. Paste a picture into chat using the Cloudflare backend. Wait for its thumbnail, then ask a question. An image uses the vision route. Overdrive is for text.
3. Open **Observatory**. Compare time to first text with total time. A dash means that the backend supplied no usable measurement. A calculation and a generated answer are different workloads.
4. Open **Forge Projects → Run preview**. Tick a box in the sample project. Stop it, edit a file and run it again. Choose **Snapshot** to save the working project on this device.
5. Open **Connect → Workflow builder**. Add Clean lines, paste a list with duplicates and press **Run locally**. Only the sequence is saved when you choose Save sequence.

## The 50 features

The table describes what this build does, including existing features. The PC options need separate software. Review roles make real model requests and may use the same underlying model. The number of roles is independent of the number of available models.

### Chat and reasoning

| # | Feature | Where it works and what it does |
|---|---|---|
| 1 | Adaptive Intelligence | Overdrive settings can raise Fast to Thinking for challenging prompts. A one-shot Overdrive request resets after the turn. |
| 2 | Model Router | Chat speed can choose a response mode by task and length. Manual choices and image routing take priority. Actual models depend on the backend. |
| 3 | Self-Verification | Council → Self-verification drafts an answer, then asks a second pass to find and correct errors. |
| 4 | Context Intelligence | Chat matches relevant notes and handles explicit topic changes. Use “new topic” to omit the prior discussion. |
| 5 | Language Engine | Chat preserves the original message and uses matching rules for common English, French and Dutch shorthand and typos. |
| 6 | Council | Analyst and Skeptic write separate drafts. The Judge compares both. Read each answer or download it. |
| 7 | Confidence Engine | Chat flags selected uncertainty phrases, incomplete fences, repeated output and some arithmetic inconsistencies. These checks cannot establish factual accuracy. |
| 8 | Predictive Tools | A composer shortcut suggests a relevant workspace as you type. You choose whether to open it. |
| 9 | Smart Clarification | Reflex asks for the missing material on short first messages such as “Fix this” when nothing was attached. |
| 10 | Reflex | Fast handles supported arithmetic and first greetings locally. Turn it off in Chat speed to use the model. |

### Speed and resources

| # | Feature | Where it works and what it does |
|---|---|---|
| 11 | Turbo Cache | Reuses deterministic calculations in this tab. Ordinary chat answers stay out of this cache. Clear it with Reset measurements. |
| 12 | Model Warmup | AI backend can load WebGPU models or preload an installed Ollama model and set its retention time. |
| 13 | Parallel Processing | Independent cloud reviews can overlap. A single selected local model runs sequentially. |
| 14 | Speculative Decoding | The optional PC launcher can request a smaller draft model or n-gram speculation. This needs a compatible llama.cpp build and models. Measure the effect locally. |
| 15 | Context Compression | Fast trims older turns to a character budget. It keeps recent pairs and the current prompt. Code and literal tasks skip this optimization. |
| 16 | GPU Load Balancer | At server launch the PC helper checks NVIDIA memory and activity. It selects a GPU, splits layers across multiple eligible devices on request or falls back to CPU. It does not migrate running models. |
| 17 | Priority Scheduler | Waiting chat requests go ahead of queued reviews. Already running jobs finish or can be stopped. |
| 18 | Gaming Mode | Limits the chat and review queue to one running job, shortens ordinary local generation, requests Ollama unload after use and pauses Dream. The PC launcher has separate gaming settings. |
| 19 | Network Optimizer | Chat speed reduces Fast context when the browser signals data saving or a slow connection. Streaming shows text as it arrives. |
| 20 | Performance Dashboard | Observatory reports time to first text, total time, cache hits, queue depth, recent results and a timing export without prompt text. Token speed requires backend counters. |

### Forge Projects

| # | Feature | Where it works and what it does |
|---|---|---|
| 21 | Dedicated Coding Engine | Set a coding mode or select a separate installed Ollama model in Chat speed. Draft a request with the current source excerpt in Forge Projects. |
| 22 | Repository Intelligence | Import a folder or selected GitHub files. Rescan to find declarations, source locations and missing JavaScript imports. This is a lightweight source scan. |
| 23 | Visual Debugger | A preview reports console messages, runtime errors, duplicate IDs and some missing labels. Line numbers refer to the assembled preview. |
| 24 | Live Preview | Start and stop an isolated web preview. Optionally refresh after typing. Use local styles and classic scripts. Remote assets and module imports are unsupported. |
| 25 | Multi-Agent Development | Team review passes bounded drafts from architecture to implementation, testing and final review. Inspect proposed files before opening them. These roles cannot run tests or modify the repository. |
| 26 | Dependency Manager | Edit version entries in package.json without installing packages. Rescan to check the result. |
| 27 | Automatic Test Generator | Generate Node smoke tests for file content, JSON syntax, viewport and unique HTML IDs. Run them on a reviewed export. |
| 28 | Code Time Machine | Save and restore up to twelve local snapshots within a shared storage budget. Export important work before clearing browser data. |
| 29 | Game Development Mode | Name one engine in the brief or choose it manually. Check the source, then use Blender → Game export in 3D Studio to prepare a static model for Roblox, Unity or Unreal. Build and play in the matching editor. |
| 30 | Project Builder | Build with AI checks proposed files and offers one optional Phoenix retry. Source ZIP includes a static check summary. Alternatively, create a local starter. Edit, import, download, export JSON and reopen projects. Imports allow up to 80 files and 550,000 characters in total. |

### Connect

| # | Feature | Where it works and what it does |
|---|---|---|
| 31 | ORIVANE Connect | [Public MCP setup](https://orivane-mcp.jessicaridelle.workers.dev/) gives ChatGPT read-only access to feature guides, workspace links and published test counts. The optional local and OAuth project helpers are separate. |
| 32 | Universal MCP Client | The browser client supports compatible Streamable HTTP tool listings, JSON and event-stream replies. Only explicitly approved calls to tools marked read-only are offered. Browser access and server support are required. |
| 33 | Plugin Marketplace | A built-in catalogue of local text tools supports installation, removal, import and export. There is no public marketplace backend. |
| 34 | Plugin Creator | Combine up to twelve supported text operations. Plugins contain data and cannot run arbitrary code. |
| 35 | Blender Connect | Export shapes and materials to JSON and import them into a new Blender collection. This is a one-way file transfer. |
| 36 | GitHub Connect | Read public repositories, recent commits, issues and pull requests. Choose source files to open in Forge. No account tokens, private access or remote writes. |
| 37 | Creative Connect | Create a palette, export CSS colors, arrange primitives and open other creative tools. |
| 38 | Permission Center | Review Connect grants and activity in this tab, revoke an endpoint or disconnect all. This controls Connect, independently of your main chat backend. |
| 39 | Workflow Builder | Chain local tools and save a sequence. Copy the output into a draft or download it. |
| 40 | Distributed Server Connect | Add up to four compatible model endpoints. Route an individual prompt to the least busy server, using recent latency for ties. Council also supports selecting endpoints. |

### Experiments and oversight

| # | Feature | Where it works and what it does |
|---|---|---|
| 41 | Dream | Generate local idea prompts now or on a schedule while the tab is visible and idle. An overdue schedule catches up on return. |
| 42 | Evolution | Evolution Lab runs synthetic routing checks, including shorthand and typos. [Open the observer](https://jessicaridelle-beep.github.io/Nexus-ai/lab.html). No automatic model training occurs. |
| 43 | Arena | Compare two independent replies to the same task and select a preference for the current comparison. |
| 44 | World | Change rainfall and plant growth in an interactive grassland model. Advance up to 5,000 days and export CSV. |
| 45 | DNA | Restore earlier local personality and behavior settings. Saved versions can contain custom instructions. |
| 46 | Timeline | Branch a chat and review project snapshots, restores, proposed changes and manually entered decisions. |
| 47 | Collective | Planner, specialist and critic provide separate proposals. An editor synthesizes their work. |
| 48 | Genesis | Create a one-turn specialist or open the project generator for a plan and initial implementation. For a custom implementation, choose Build with AI and review the resulting source before running it. |
| 49 | Guardian | Checks supported attachment formats, sizes, dimensions and read limits. Chat removes detected repetition from display and history. Archives are excluded. Review files before running code. |
| 50 | Observatory | Refresh Worker health and the latest published test report. Review failed checks, recent chat activity, browser heap if exposed and local Ollama memory on request. |

## Public ChatGPT connector

Open [ChatGPT & MCP in ORIVANE](https://jessicaridelle-beep.github.io/Nexus-ai/#workspace=chatgpt) or choose **Workspaces → Connect → ChatGPT & MCP**. Use **Copy URL** to copy `https://orivane-mcp.jessicaridelle.workers.dev/mcp`.

1. On the web, open [ChatGPT Plugins](https://chatgpt.com/plugins). If your account allows it, select **+ → Add custom MCP server**.
2. Name it **ORIVANE**, paste the server URL and select **No authentication**. Review the three read-only tools before creating and installing the plugin.
3. In a new [ChatGPT](https://chatgpt.com/) conversation, select **@ORIVANE**. Try “Find the guide for Arena and give me its workspace link.”

Anyone can query this endpoint. Use only short product keywords and workspace names. It has no account connection, access to files, chat history or admin controls. Opening a workspace link takes you to the panel on your own device. You choose any actions there.

| Tool | Example input | Result |
|---|---|---|
| `orivane_features` | `{"query":"Arena"}` | Matching guides and workspace links. Use the returned next offset for another page. |
| `orivane_workspaces` | `{"workspace":"builder"}` | A link to Forge Projects. An empty object lists all supported links. |
| `orivane_test_totals` | `{}` | Report time and aggregate code and browser test results. No test run is started. |

You can try each example in ORIVANE without adding a plugin. Listing tools and sending arguments require separate approvals. Revoke a tab’s access in **Connect → Permission center**. Manage the ChatGPT plugin separately in ChatGPT.

The public MCP service runs separately from the chat backend and the project helpers below. See [OpenAI’s custom server guide](https://developers.openai.com/api/docs/guides/custom-mcp-server) for availability and setup.

## Optional PC setup

Download the helpers from this repository and review them. Use Python 3.10 or later. Each service runs on the computer where you start it. A tablet’s loopback address refers to that tablet.

### Turn a brief into a project

Open **Forge Projects**, choose a target and enter a brief. Select **Build with AI** to generate a new project with one model request. This sends your project name, platform and brief along with the generation instructions. For an edit that uses existing source, choose **Draft coding request** and inspect the excerpt in chat first.

The proposed files stay separate until you choose **Open proposed project**. Review the file selector and generated code first. The builder adds smoke tests. It cannot verify that generated code works. Web previews start only when you choose **Run preview**. A chat answer with complete named files can also open directly in Forge Projects.

### Unpack a Forge export

Choose **Export project**. You can reopen the resulting JSON directly in Forge Projects. To create a source folder locally, choose a new destination and run the importer. Review the sources before running any code.

```sh
python orivane-local.py import Launch-plan.orivane.json Launch-plan
cd Launch-plan
node --test project.test.mjs
```

### Read selected files over MCP

An MCP host that supports local stdio can launch `python orivane-mcp.py README.md src/example.js` with reviewed files. Use the actual paths you want to share. For ORIVANE in a browser on the same PC, run the following command and approve the displayed list.

```sh
python orivane-mcp.py --browser README.md
```

Open **Connect → MCP client** and enter `http://127.0.0.1:8765/mcp`. Use the default revision. Call `list_files` with `{}`, then `read_file` with `{"index":0}`. Each browser call asks separately. The bridge reads up to 30 individual files into memory at launch. Restart it to refresh the snapshot.

While the browser bridge runs, other local processes and pages on the same GitHub Pages origin could also read those snapshots. Exclude credentials and private material. Press Ctrl+C to stop the bridge. Disconnecting in ORIVANE cancels the tab’s requests only. Keep the service on loopback. A remote ChatGPT connector needs its own authorized deployment and pairing.

### Private ChatGPT connector

The optional [OAuth server](orivane-connect.py) is separate from the public website and the loopback bridge. It supports a single approved account and an individual registered OAuth client. It cannot publish, write files or execute commands. Only the files explicitly selected at launch are available.

For an operator with a dedicated HTTPS host and an existing OAuth provider, the setup is as follows.

1. Configure the provider to issue short-lived RS256 access tokens for the exact resource URL ending in `/mcp`. Enable PKCE and the `project:read` scope. Tokens must include `iss`, `sub`, `aud`, `iat`, `exp`, `client_id` and `scope`. The client ID and owner subject must match this installation. Keep credentials at the provider.
2. On that host, keep [orivane-mcp.py](orivane-mcp.py) and [orivane-connect.py](orivane-connect.py) together. In a separate Python environment install the dependencies from [requirements-connect.txt](requirements-connect.txt). Use a trusted reverse proxy with HTTPS, a preserved Host header and request limits to forward the MCP and discovery routes to the loopback process. Keep logs free of authorization headers and request bodies.
3. Replace the illustrative public configuration below with your own host, issuer, provider signing-key URL, owner subject and public client ID. Choose reviewed source files only. Do not paste passwords, access tokens or signing keys into the command. Approve the file list when prompted.

```sh
python -m pip install -r requirements-connect.txt
python orivane-connect.py --resource https://project.example.org/mcp --issuer https://login.example.org/ --jwks https://login.example.org/keys --owner owner-subject --client-id registered-client README.md
```

4. Serve `/mcp`, `/.well-known/oauth-protected-resource` and `/.well-known/oauth-protected-resource/mcp` from the process on port 8766. Confirm that discovery returns the expected audience and that an unauthenticated request to the tools returns HTTP 401. The OAuth provider handles sign-in. Complete pairing in the authorized ChatGPT account using the resource URL.
5. The available tools are `list_files`, `find_text` and `read_file`. A read returns at most 12,000 characters at once. Stop the process to withdraw these snapshots and revoke access at the provider when finished. Local tests use a temporary identity. They cannot validate your provider, reverse proxy or account.

See the [OpenAI authentication guide](https://developers.openai.com/apps-sdk/build/auth/) for the host and identity-provider requirements.

### Run a local model

Ollama and WebGPU have their own **AI backend** panel. For a separate local model endpoint, use a trusted GGUF model and a compatible llama.cpp installation with `llama-server` on your PATH.

```sh
python orivane-local.py serve "model.gguf" --gaming --speculative
```

To try a compatible smaller draft model on a machine with multiple NVIDIA GPUs, use the alternative below. Omit `--multi-gpu` on a single-GPU PC.

```sh
python orivane-local.py serve "model.gguf" --draft-model "draft.gguf" --multi-gpu
```

These settings are optional. The draft model must be compatible with the target model and tokenizer. The launcher estimates memory for both. The multi-GPU option divides the layers in proportion to estimated free memory after reservations. Gaming reserves more headroom and reduces parallelism. Speculation requires support for `--spec-type ngram-simple`. Check your installed build against the [llama.cpp server options](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md). If an option is unavailable, omit that flag. Inspect the selected device before confirming. GPU selection uses a startup estimate, and it cannot guarantee a model will fit.

Open **Connect → Model servers**, leave `http://127.0.0.1:8080/v1` for the local launcher and press **Connect**. Review the model, destination and prompt before sending. This client requires browser-accessible endpoints without embedded credentials. Do not expose an unauthenticated model server publicly. Stop the local process when finished.

### Import into Blender

In **Connect → Creative Connect**, add objects, choose their colors and export the Blender scene. In Blender’s Scripting workspace, open the reviewed [importer](blender-import.py), enter Object Mode and run the script. Pick the exported JSON when prompted. The importer adds up to 24 primitives to a new collection. Existing objects are preserved.

## Checks for contributors

```sh
node --test scripts/*.test.mjs voice/tests/*.test.mjs
python scripts/connect_test.py
python scripts/remote_connect_test.py
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/check-blender.py
node scripts/orivane-browser-tests.mjs
node scripts/orivane-diagnostics.mjs
```

The remote connector tests require the optional OAuth server packages. The browser checks require Playwright and Chromium. The [published report](Orivane-report.json) records the source commit it tested. The report may arrive after the website updates.
