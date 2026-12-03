# OMNI (Project J.A.R.V.I.S.)

**Language:** **English** | [Русский](README.ru.md)

[Download Setup (.exe)](#download) | [User Guide](#user-guide) | [How It Works](#how-it-works) | [Build from Source](#build-from-source) | [Roadmap](#roadmap) | [Feature Request](#feature-request)

---

## About the Project

OMNI is a local-first desktop AI assistant and OS automation workstation built as my bachelor's thesis project at Vilnius Gediminas Technical University (VILNIUS TECH).

The main idea is simple: you install one normal Windows `.exe` file, and everything works out of the box without installing Java, Python, or setting up five separate servers. By default, OMNI runs locally on your machine using Ollama, and if you want faster cloud models (NVIDIA NIM, Groq, Google Gemini, OpenRouter, OpenAI, or Anthropic), you can optionally paste your own API keys (BYOK) inside the app settings.

Repository: `https://github.com/vasavass/Omni`

---

<a id="download"></a>
## Download

Get the latest Windows x64 one-click installer from GitHub Releases:

- **[Download OMNI_0.1.0-beta_x64-setup.exe (v0.1.0-beta)](https://github.com/vasavass/Omni/releases/latest/download/OMNI_0.1.0-beta_x64-setup.exe)**
- [View All Releases](https://github.com/vasavass/Omni/releases)

What is inside the installer:
- Native desktop UI (`omni-desktop`, React + TypeScript + Rust / Tauri v2)
- Bundled Java brain (`jarvis-core.jar`) and a minimal custom `omni-jre` (~47 MB via `jlink`, so users do not need Java installed)
- Bundled C++ voice engine (`jarvis_voice.exe` with openWakeWord, `whisper.cpp`, and Piper TTS for EN/RU/LT)

Note: For local offline inference, install [Ollama](https://ollama.com/) and pull at least one lightweight model (for example `qwen3:4b-instruct` or `qwen3.5:4b`).

---

<a id="how-it-works"></a>
## How It Works Right Now

OMNI splits the work across three parts that start together when you open the app:

1. **C++ Voice Engine (`jarvis-voice-cpp`, port `5000`)**
   - Listens continuously on your microphone with `miniaudio` using a lock-free ring buffer.
   - Detects the wake word **"Hey Jarvis"** locally via ONNX (`openWakeWord`) with echo protection so it does not trigger on its own voice.
   - Transcribes speech offline with `whisper.cpp` (filtered to English, Russian, and Lithuanian).
   - Synthesizes voice responses offline via `libpiper` in EN, RU, or LT and supports instant 1ms barge-in when interrupted.

2. **Java Core Brain (`Jarvis`, port `8080`)**
   - Spring Boot backend running a ReAct agent loop (multi-step planning + tool execution + memory window).
   - Hybrid LLM routing: cascades across configured cloud providers (NVIDIA NIM, Groq, Gemini) and falls back to local Ollama (`num_ctx=4096` to avoid RAM/VRAM spikes), or runs 100% offline in `STRICT_LOCAL` mode.
   - OS action strategies: launching whitelisted programs (`OPEN_APP` with a ~4ms fast path), code generation with clipboard paste (`GENERATE`, `COPY`), Word `.docx` (`GENERATE_DOC`) and PowerPoint `.pptx` (`GENERATE_PPTX`) generation via Apache POI, volume/window control (`SYSTEM_CMD`), web search and YouTube/Spotify playback (`SEARCH`, `PLAY_FIRST`), and dynamic language switching (`SETTINGS`).
   - Streaming model downloader (`POST /api/models/pull`) that pulls Ollama tags or Hugging Face GGUF models (`hf.co/user/repo:quant`) with live SSE progress.
   - All user API keys, active models, and app whitelist entries are stored locally in `%APPDATA%\OMNI\user-settings.json` (never hardcoded in the repository or `.jar`).

3. **Desktop Workstation (`omni-desktop`, Rust + Tauri v2)**
   - Automatically starts Java Core and the C++ Voice Engine silently in the background on launch and stops them cleanly on exit.
   - Runs in the system tray with global `Alt + Space` shortcut to summon or hide the window from anywhere.
   - Includes 5 tabs: Agent Workspace (`Ctrl+1`), Capabilities & Whitelist (`Ctrl+2`), Model Arsenal (`Ctrl+3`), Cloud & Failover (`Ctrl+4`), and Telemetry & Settings (`Ctrl+5`).

---

<a id="user-guide"></a>
## User Guide

### 1. First Launch
1. Run `OMNI_0.1.0-beta_x64-setup.exe` and complete the setup wizard.
2. Open **OMNI**. Wait 8-10 seconds for the status indicators in the left sidebar (`Spring Boot Core :8080` and `C++ Voice Engine :5000`) to turn active.
3. Choose your preferred language (`EN` / `RU`) and theme (`Obsidian Dark` / `Paper Light`) in the onboarding screen or top bar.

### 2. Using Voice Commands
1. Say **"Hey Jarvis"**. You will hear a short confirmation chime.
2. Speak your command naturally in English, Russian, or Lithuanian (you have ~5.6 seconds to start speaking and ~2.4 seconds for pauses between words).
3. Examples:
   - `"Open notepad"` or `"Открой блокнот"`
   - `"Open notepad and write a Python Snake game"`
   - `"Create a PowerPoint presentation about neural networks"`
   - `"Set volume to 40 percent"`
   - `"Play first Linkin Park Numb on YouTube"`
4. To interrupt Jarvis while speaking, say **"Stop"** / **"Jarvis stop"** / **"Стоп"**, or press **Wake / Interrupt** in the workspace.
5. Press **`Alt + Space`** anywhere in Windows to quickly bring up or hide the OMNI window.

### 3. Adding Your Programs to the App Whitelist (`Ctrl+2`)
For safety, OMNI only launches programs that are explicitly listed in your App Whitelist:
1. Open the **Capabilities & Whitelist** tab (`Ctrl+2`).
2. Either click one of the quick presets (Chrome, VS Code, Steam, Explorer, Paint, etc.) or enter a short voice alias (for example `telegram`) and click **Browse** to pick the `.exe` file.
3. Click **Add to Whitelist** and optionally **Test Launch**.
4. Now you can say `"Hey Jarvis, open telegram"` and it launches immediately.

### 4. Local Models and Hugging Face Downloads (`Ctrl+2` / `Ctrl+3`)
1. Make sure [Ollama](https://ollama.com/) is installed and running (`127.0.0.1:11434`).
2. In **Capabilities & Whitelist** (`Ctrl+2`), paste an Ollama model tag (like `qwen3:4b-instruct`) or a Hugging Face GGUF link (like `https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF:Q4_K_M`) and click **Pull Model** to watch live download progress.
3. In **Model Arsenal** (`Ctrl+3`), assign models independently to `CHAT`, `CODER`, `REASONING`, and `VISION`, or use the Global Override Matrix to apply one model to all roles.

### 5. Connecting Cloud API Keys (Optional BYOK, `Ctrl+4`)
1. Open **Cloud & Failover** (`Ctrl+4`).
2. Paste your own API keys for **NVIDIA NIM**, **Groq**, **Google Gemini**, **OpenRouter**, **OpenAI**, or **Anthropic** and click **Save**.
3. Keys are saved privately on your PC in `%APPDATA%\OMNI\user-settings.json`. Switch between `HYBRID_AUTO` (cloud first, local GPU fallback) and `STRICT_LOCAL` (100% offline Ollama) at any time from the top bar.

### 6. Troubleshooting and Logs
If something does not start or respond as expected, press `Win + R`, type `%APPDATA%\OMNI`, and check:
- `jarvis-core.log` (Java backend logs)
- `voice-engine.log` (C++ Wake Word / Whisper / Piper logs)
- `user-settings.json` (your saved models, API keys, and app whitelist)

---

<a id="build-from-source"></a>
## Build from Source

Prerequisites on Windows:
- JDK 21+ (with `jlink`)
- Node.js 20+ and Rust toolchain (for Tauri v2)
- Visual Studio 2022 C++ CMake tools (only if rebuilding `jarvis-voice-cpp`)

One-click release build (builds Fat JAR, generates `omni-jre`, stages `voice-engine`, and builds `OMNI_0.1.0-beta_x64-setup.exe`):

```powershell
powershell -ExecutionPolicy Bypass -File .\build-omni-release.ps1
```

Manual steps:
1. Build Java Fat JAR:
   ```powershell
   cd Jarvis
   .\mvnw.cmd clean package -DskipTests
   ```
2. Generate custom JRE:
   ```powershell
   jlink --add-modules java.base,java.logging,java.xml,java.sql,java.naming,java.desktop,java.management,jdk.management,java.net.http,java.instrument,java.security.jgss,jdk.crypto.ec,jdk.unsupported,jdk.zipfs --strip-debug --no-man-pages --no-header-files --compress=zip-6 --output omni-jre
   ```
3. Place `jarvis-core.jar`, `omni-jre/`, and `voice-engine/` into `omni-desktop/src-tauri/resources/` and run:
   ```powershell
   cd omni-desktop
   npm install
   npm run tauri build
   ```

---

<a id="roadmap"></a>
## Roadmap (v20.0)

Project mission: build a sovereign, local-first autonomous AI workstation with an optional hybrid cloud cascade (BYOK / Free Supercluster), packaged into a single native installer. Developed as a Bachelor's thesis at Vilnius Gediminas Technical University (VILNIUS TECH).

### Completed Foundation (Stages 1-6)
- [x] **Stage 1: Spring Boot Core, WebSockets & Async Queue** (`JarvisApplication`, `WebSocketConfig`, `JarvisAudioWebSocketHandler`, `LinkedBlockingQueue`).
- [x] **Stage 2: C++ Voice Engine (`jarvis-voice-cpp`)** - `miniaudio` lock-free ring buffer, 3-stage ONNX `openWakeWord` ("Hey Jarvis"), `whisper.cpp` with 3-language filter (EN/RU/LT), `libpiper` TTS with 3 voices, and 1ms barge-in.
- [x] **Stage 3: OS Tool Arsenal (Strategy Pattern)** - `OPEN_APP`, `SEARCH`, `PLAY_FIRST`, `COPY`, `SYSTEM_CMD`, `SETTINGS`, `GENERATE` (code injection), `GENERATE_DOC` (Word `.docx`), `GENERATE_PPTX` (PowerPoint `.pptx`).
- [x] **Stage 4: Conversation Memory & Resilient JSON Parser** (`ConversationService` sliding window, `JsonResponseParserService`, `PromptService`, `ToolRegistry`).
- [x] **Stage 5: Autonomous ReAct Loop (`JarvisAiWorker`)** - multi-step planning, `[TOOL_RESULT]` feedback, duplicate call protection, single-step fast-exit, and instant cancellation.
- [x] **Stage 6: 9-Tier AI Hub, Hardware Inspector & Hybrid Cloud Failover** - `HardwareInspectorService` (64-bit Windows VRAM detection + spillover math), `ModelRegistryService` (26-model catalog, per-role routing, Global Override), and `LlmService` (cloud cascade with 60s cooldown + local Ollama fallback).

### Current Stage (Stage 7: OMNI Desktop App & All-in-One Setup.exe)
- [x] **7.1 - 7.4 Bridge & Desktop UI** - Global CORS, custom model registration (`POST /api/models/custom`), live SSE stream (`GET /api/jarvis/events`), Tauri v2 desktop app (Obsidian Dark / Paper Light, EN/RU, Onboarding, System Tray, `Alt+Space`).
- [x] **7.5.1 Security & Repo Hygiene** - Removed personal keys from `application.yml` (replaced with `${ENV_VAR:}`), moved `user-settings.json` to `%APPDATA%\OMNI\user-settings.json`, strict `.gitignore`.
- [x] **7.5.2 Streaming Model Downloader** - `POST /api/models/pull` supporting Ollama tags and Hugging Face GGUF (`hf.co/{user}/{repo}:{quant}`) with throttled SSE progress (`0% -> 100%`).
- [x] **7.5.3 One-Click Sidecar Launcher** - Bundled Fat JAR + `omni-jre` + `jarvis_voice.exe` inside Tauri with automatic silent startup and clean shutdown.
- [x] **7.5.4 First Public Release (`v0.1.0-beta`)** - Clean public repository and `OMNI_0.1.0-beta_x64-setup.exe` for testers.
- [ ] **7.5.5 Auto-Install Ollama Check** - Automatic `ollama --version` check at startup with optional one-click `winget` / `OllamaSetup.exe` installation.

### Upcoming Stages (Stages 8-11)
- [ ] **Stage 8: Universal Autonomous OS Agent (Plan-Act-Observe-Reflect)**
  - **8.1 Deep ReAct Planner (15-25 steps)** on the `REASONING` model with self-healing retries.
  - **8.2 Sandboxed File System & Terminal Tools** (`FileSystemStrategy`, `ShellExecutionStrategy`) inside `~/OMNI_Workspace` with Human-in-the-Loop Approve / Deny cards in the GUI.
  - **8.3 Universal MCP Client (Model Context Protocol in Java)** over JSON-RPC 2.0 (`stdio` / SSE) for Blender (`bpy`), IDE, Git, and Playwright browser automation.
  - **8.4 Computer Use (ScreenVisionStrategy)** - screen capture + `VISION` model coordinate detection for clicking and typing in any Windows app without an API.
- [ ] **Stage 9: Long-Term Memory & Local RAG**
  - **9.1 Persistent Chat History** (SQLite / H2 + Flyway).
  - **9.2 Local Vector Search (RAG)** using Ollama embeddings (`nomic-embed-text`) for indexing PDF, DOCX, Markdown, and user codebases.
- [ ] **Stage 10: Enterprise Backend & Extensibility**
  - **10.1 Event Bus Profile** (Apache Kafka / Docker Compose optional server mode for telemetry and heavy async jobs).
  - **10.2 Plugin System & Voice Macros** (custom command chains like Study Mode or Stream Mode).
- [ ] **Stage 11: Cross-Platform Linux Support, CI/CD & Thesis Defense**
  - **Linux Support** - native `.AppImage` / `.deb` build for `omni-desktop`, Linux audio/ALSA/PulseAudio capture in `jarvis-voice-cpp`, and XDG config paths (`~/.omni/user-settings.json`).
  - **11.1 GitHub Actions CI/CD** - automated builds for `Jarvis`, `jarvis-voice-cpp`, and `omni-desktop` on `v*` tags.
  - **11.2 Tauri Auto-Updater** - automatic updates from GitHub Releases.
  - **11.3 Bachelor's Thesis Package (VILNIUS TECH)** - C4 architecture diagrams, latency benchmarks (C++ vs Java vs Cloud vs Local GPU), and live autonomous agent demo.

---

<a id="feature-request"></a>
## Feature Request

If you want to suggest a new capability, integration, voice command, or improvement, please open a Feature Request on GitHub:

- **[Submit a Feature Request](https://github.com/vasavass/Omni/issues/new?template=feature_request.md)**
- [Browse Open Issues & Requests](https://github.com/vasavass/Omni/issues)
