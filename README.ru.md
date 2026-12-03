# OMNI (Проект J.A.R.V.I.S.)

**Язык:** [English](README.md) | **Русский**

[Скачать установщик (.exe)](#download) | [Руководство пользователя (User Guide)](#user-guide) | [Как это работает](#how-it-works) | [Сборка из исходников](#build-from-source) | [Дорожная карта (Roadmap)](#roadmap) | [Предложить идею (Feature Request)](#feature-request)

---

## О проекте

OMNI - это локальный десктопный AI-ассистент и рабочая станция для автоматизации ОС с гибридным облачным каскадом (BYOK). Проект разрабатывается в качестве дипломной работы бакалавра в Вильнюсском техническом университете имени Гедиминаса (VILNIUS TECH / ВГТУ).

Главная идея проекта: пользователь скачивает один обычный установщик `.exe` для Windows, и всё работает сразу из коробки без ручной установки Java, Python или настройки нескольких серверов. По умолчанию OMNI работает локально через Ollama, а при желании можно добавить свои API-ключи (NVIDIA NIM, Groq, Google Gemini, OpenRouter, OpenAI, Anthropic) прямо в интерфейсе.

Репозиторий: `https://github.com/vasavass/Omni`

---

<a id="download"></a>
## Скачать

Актуальный установщик для Windows x64 в формате one-click лежит в разделе GitHub Releases:

- **[Скачать OMNI_0.1.0-beta_x64-setup.exe (v0.1.0-beta)](https://github.com/vasavass/Omni/releases/latest/download/OMNI_0.1.0-beta_x64-setup.exe)**
- [Все релизы проекта](https://github.com/vasavass/Omni/releases)

Что уже упаковано внутри установщика:
- Десктопный интерфейс (`omni-desktop`, React + TypeScript + Rust / Tauri v2)
- Встроенное Java-ядро (`jarvis-core.jar`) и урезанная портативная JRE `omni-jre` (~47 МБ через `jlink`, системная Java не нужна)
- Голосовой движок на C++ (`jarvis_voice.exe` с `openWakeWord`, `whisper.cpp` и Piper TTS для EN/RU/LT)

Примечание: для локальной работы без облачных ключей установите [Ollama](https://ollama.com/) и загрузите любую компактную модель (например, `qwen3:4b-instruct` или `qwen3.5:4b`).

---

<a id="how-it-works"></a>
## Как всё работает сейчас

OMNI состоит из трёх компонентов, которые автоматически запускаются вместе при открытии приложения:

1. **Голосовой движок на C++ (`jarvis-voice-cpp`, порт `5000`)**
   - Непрерывно слушает микрофон через `miniaudio` с кольцевым буфером (lock-free).
   - Офлайн-детектор ключевой фразы **"Hey Jarvis"** на ONNX (`openWakeWord`) с защитой от эха собственных динамиков.
   - Офлайн-распознавание речи через `whisper.cpp` со строгим фильтром на 3 языка: русский, английский и литовский.
   - Офлайн-озвучка ответов через `libpiper` (EN, RU, LT) и перебивание речи за 1 мс.

2. **Мозг на Java (`Jarvis`, порт `8080`)**
   - Бэкенд на Spring Boot с циклом агента ReAct (многошаговое планирование, вызов инструментов, память диалога).
   - Гибридная маршрутизация LLM: каскад по облачным провайдерам (NVIDIA NIM, Groq, Gemini) с фоллбэком на локальную Ollama (`num_ctx=4096` против перерасхода памяти) или полностью офлайн-режим `STRICT_LOCAL`.
   - Стратегии управления ОС: быстрый запуск программ из белого списка (`OPEN_APP`, ~4 мс fast-path), генерация кода с авто-вставкой в редактор (`GENERATE`, `COPY`), создание документов Word `.docx` (`GENERATE_DOC`) и презентаций PowerPoint `.pptx` (`GENERATE_PPTX`) через Apache POI, управление громкостью и окнами (`SYSTEM_CMD`), поиск и мгновенное воспроизведение в YouTube/Spotify/Google (`SEARCH`, `PLAY_FIRST`), смена языка (`SETTINGS`).
   - Потоковый загрузчик моделей (`POST /api/models/pull`) для тегов Ollama и GGUF-моделей с Hugging Face (`hf.co/user/repo:quant`) с прогресс-баром через SSE.
   - Все API-ключи, выбранные модели и белый список программ хранятся локально в `%APPDATA%\OMNI\user-settings.json` и не попадают в репозиторий или `.jar`.

3. **Десктопная оболочка (`omni-desktop`, Rust + Tauri v2)**
   - Тихо запускает Java Core и C++ Voice Engine в фоне без лишних консольных окон и корректно завершает их при закрытии.
   - Работает в системном трее и вызывается из любого окна по горячей клавише `Alt + Space`.
   - 5 вкладок: Рабочая область (`Ctrl+1`), Функционал и Whitelist (`Ctrl+2`), Арсенал моделей (`Ctrl+3`), Облако и Failover (`Ctrl+4`), Телеметрия и настройки (`Ctrl+5`).

---

<a id="user-guide"></a>
## Руководство пользователя (User Guide)

### 1. Первый запуск
1. Запустите `OMNI_0.1.0-beta_x64-setup.exe` и пройдите установку.
2. Откройте **OMNI**. Подождите 8-10 секунд, пока индикаторы в левой панели (`Spring Boot Core :8080` и `C++ Voice Engine :5000`) станут активными.
3. Выберите язык интерфейса (`EN` / `RU`) и тему (`Obsidian Dark` / `Paper Light`) в мастере настройки или в верхней панели.

### 2. Голосовое управление
1. Произнесите **"Hey Jarvis"**. Прозвучит короткий звуковой сигнал готовности.
2. Спокойно скажите команду на русском, английском или литовском (есть ~5.6 сек на начало фразы и ~2.4 сек на паузы между словами).
3. Примеры команд:
   - `"Открой блокнот"` или `"Open notepad"`
   - `"Open notepad and write a Python Snake game"`
   - `"Сделай презентацию PowerPoint про нейросети"`
   - `"Поставь громкость на 40 процентов"`
   - `"Включи первый трек Linkin Park Numb на YouTube"`
4. Чтобы остановить речь Джарвиса, скажите **"Стоп"**, **"Замолчи"**, **"Jarvis stop"** или нажмите **Разбудить / Стоп**.
5. Нажмите **`Alt + Space`** из любого окна Windows, чтобы быстро показать или скрыть окно OMNI.

### 3. Белый список программ (App Whitelist, `Ctrl+2`)
Ради безопасности Джарвис открывает только те программы, которые добавлены в белый список:
1. Перейдите во вкладку **Функционал и Whitelist** (`Ctrl+2`).
2. Выберите готовый шаблон (Chrome, VS Code, Steam, Explorer, Paint и т.д.) или введите короткое имя (например, `telegram`) и нажмите **Обзор...**, чтобы выбрать `.exe` файл.
3. Нажмите **Добавить в Whitelist** и при желании **Проверить**.
4. После этого команду `"Hey Jarvis, open telegram"` или `"Джарвис, открой телеграм"` можно вызывать голосом.

### 4. Локальные модели и загрузка с Hugging Face (`Ctrl+2` / `Ctrl+3`)
1. Убедитесь, что [Ollama](https://ollama.com/) установлена и запущена (`127.0.0.1:11434`).
2. Во вкладке **Функционал и Whitelist** (`Ctrl+2`) вставьте тег Ollama (например `qwen3:4b-instruct`) или ссылку Hugging Face на GGUF (например `https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF:Q4_K_M`) и нажмите **Скачать модель**.
3. Во вкладке **Арсенал моделей** (`Ctrl+3`) можно отдельно назначить модели для ролей `CHAT`, `CODER`, `REASONING` и `VISION`, либо применить одну модель сразу ко всем ролям.

### 5. Подключение облачных API-ключей (опционально BYOK, `Ctrl+4`)
1. Откройте вкладку **Облако и Failover** (`Ctrl+4`).
2. Введите свои ключи для **NVIDIA NIM**, **Groq**, **Google Gemini**, **OpenRouter**, **OpenAI** или **Anthropic** и нажмите **Сохранить**.
3. Ключи сохраняются только на вашем ПК в `%APPDATA%\OMNI\user-settings.json`. В верхней панели можно в любой момент переключаться между `HYBRID_AUTO` (сначала облако, потом локальный GPU) и `STRICT_LOCAL` (100% офлайн на Ollama).

### 6. Логи и диагностика
Нажмите `Win + R` и введите `%APPDATA%\OMNI` - в этой папке находятся:
- `jarvis-core.log` (логи Java-ядра)
- `voice-engine.log` (логи C++ Wake Word / Whisper / Piper)
- `user-settings.json` (ваши настройки, модели, ключи и белый список программ)

---

<a id="build-from-source"></a>
## Сборка из исходников

Что понадобится на Windows:
- JDK 21+ (с `jlink`)
- Node.js 20+ и Rust (для Tauri v2)
- Visual Studio 2022 C++ CMake (только если нужно пересобирать `jarvis-voice-cpp`)

Автоматическая сборка установщика в один клик (собирает Fat JAR, генерирует `omni-jre`, копирует `voice-engine` и собирает `OMNI_0.1.0-beta_x64-setup.exe`):

```powershell
powershell -ExecutionPolicy Bypass -File .\build-omni-release.ps1
```

Ручная сборка по шагам:
1. Собрать Fat JAR:
   ```powershell
   cd Jarvis
   .\mvnw.cmd clean package -DskipTests
   ```
2. Сгенерировать мини-JRE:
   ```powershell
   jlink --add-modules java.base,java.logging,java.xml,java.sql,java.naming,java.desktop,java.management,jdk.management,java.net.http,java.instrument,java.security.jgss,jdk.crypto.ec,jdk.unsupported,jdk.zipfs --strip-debug --no-man-pages --no-header-files --compress=zip-6 --output omni-jre
   ```
3. Положить `jarvis-core.jar`, `omni-jre/` и `voice-engine/` в `omni-desktop/src-tauri/resources/` и выполнить:
   ```powershell
   cd omni-desktop
   npm install
   npm run tauri build
   ```

---

<a id="roadmap"></a>
## Дорожная карта (Roadmap v20.0)

Миссия проекта: суверенный, локально-первый (Local-First) автономный AI-агент с опциональным гибридным облачным каскадом (BYOK / Free Supercluster) в формате единого нативного установщика. Проект выполняется как бакалаврская дипломная работа в Вильнюсском техническом университете имени Гедиминаса (VILNIUS TECH / ВГТУ).

### Пройденные этапы (Этапы 1-6)
- [x] **Этап 1: Ядро Spring Boot, WebSockets и асинхронная очередь** (`JarvisApplication`, `WebSocketConfig`, `JarvisAudioWebSocketHandler`, `LinkedBlockingQueue`).
- [x] **Этап 2: C++ голосовой движок (`jarvis-voice-cpp`)** - `miniaudio` (кольцевой буфер без блокировок), `openWakeWord` (3-ступенчатый ONNX-пайплайн "Hey Jarvis"), `whisper.cpp` (фильтр EN/RU/LT + повторное использование mel), `libpiper` (TTS на 3 языка) и мгновенное перебивание (1 мс Barge-In).
- [x] **Этап 3: Арсенал инструментов ОС (паттерн Стратегия)** - `OPEN_APP`, `SEARCH`, `PLAY_FIRST`, `COPY`, `SYSTEM_CMD`, `SETTINGS`, `GENERATE` (генерация кода в Блокнот), `GENERATE_DOC` (Word `.docx` через Apache POI), `GENERATE_PPTX` (PowerPoint `.pptx`).
- [x] **Этап 4: Память диалога и устойчивый JSON-парсер** (`ConversationService` со скользящим окном, `JsonResponseParserService`, `PromptService`, `ToolRegistry`).
- [x] **Этап 5: Автономный цикл ReAct (`JarvisAiWorker`)** - многошаговое планирование, обратная связь `[TOOL_RESULT]`, защита от зацикливания, быстрый выход (Single-Step Fast-Exit) и отмена устаревших ответов.
- [x] **Этап 6: 9-тировый AI Hub, диагностика железа и Hybrid Cloud Failover** - `HardwareInspectorService` (64-битный детектор VRAM через реестр Windows + математика spillover), `ModelRegistryService` (каталог из 26 моделей, назначение по ролям, Global Override) и `LlmService` (облачный каскад с cooldown 60с и фоллбэк на локальную Ollama).

### Текущий этап (Этап 7: OMNI Desktop App & All-in-One Setup.exe)
- [x] **7.1 - 7.4 Интерактивный мост и интерфейс** - глобальный CORS, регистрация своих моделей (`POST /api/models/custom`), живой поток событий SSE (`GET /api/jarvis/events`), оболочка Tauri v2 (Obsidian Dark / Paper Light, EN/RU, онбординг, системный трей, `Alt+Space`).
- [x] **7.5.1 Секреты и гигиена репозитория** - удаление личных ключей из `application.yml` (`${ENV_VAR:}`), перенос `user-settings.json` в профиль ОС (`%APPDATA%\OMNI\user-settings.json`), строгий `.gitignore`.
- [x] **7.5.2 Потоковый загрузчик моделей** - `POST /api/models/pull` с поддержкой тегов Ollama и Hugging Face GGUF (`hf.co/{user}/{repo}:{quant}`) и живым прогресс-баром (`0% -> 100%`) по SSE.
- [x] **7.5.3 One-Click Sidecar Launcher** - упаковка Fat JAR + `omni-jre` + `jarvis_voice.exe` внутрь Tauri с тихим автозапуском и чистым завершением процессов.
- [x] **7.5.4 Первый публичный релиз (`v0.1.0-beta`)** - чистый публичный репозиторий на GitHub и готовый установщик `OMNI_0.1.0-beta_x64-setup.exe`.
- [ ] **7.5.5 Авто-установка Ollama** - проверка `ollama --version` при старте из Rust с предложением автоматической установки через `winget` / `OllamaSetup.exe`.

### Планы на будущее (Этапы 8-11)
- [ ] **Этап 8: Универсальный автономный AI-агент (Plan-Act-Observe-Reflect)**
  - **8.1 Глубокий ReAct-планировщик (15-25 шагов)** на `REASONING`-модели с самоисправлением ошибок.
  - **8.2 Инструменты файловой системы и терминала** (`FileSystemStrategy`, `ShellExecutionStrategy`) внутри песочницы `~/OMNI_Workspace` с подтверждением опасных действий (Approve / Deny) в GUI.
  - **8.3 Протокол MCP (Model Context Protocol Client в Java)** по JSON-RPC 2.0 (`stdio` / SSE) для подключения Blender (`bpy`), IDE, Git и браузерной автоматизации Playwright.
  - **8.4 Computer Use (ScreenVisionStrategy)** - захват экрана и определение координат элементов интерфейса через `VISION`-модель для работы в любых программах без API.
- [ ] **Этап 9: Долгосрочная память и локальный RAG**
  - **9.1 Персистентная история чатов** (SQLite / H2 + Flyway).
  - **9.2 Локальный векторный поиск (RAG)** на эмбеддингах Ollama (`nomic-embed-text`) для работы с личными PDF, DOCX, Markdown и кодовыми базами.
- [ ] **Этап 10: Промышленный бэкенд и расширяемость**
  - **10.1 Событийная шина** (Apache Kafka / Docker Compose профиль для серверного режима телеметрии и тяжёлых задач).
  - **10.2 Плагинная система и голосовые макросы** (цепочки команд вроде "Режим учёбы" или "Режим стрима").
- [ ] **Этап 11: Поддержка Linux, CI/CD и защита диплома**
  - **Поддержка Linux** - сборка `.AppImage` / `.deb` для `omni-desktop`, захват звука ALSA/PulseAudio в `jarvis-voice-cpp` и хранение конфигурации в `~/.omni/user-settings.json`.
  - **11.1 GitHub Actions CI/CD** - автоматическая сборка `Jarvis`, `jarvis-voice-cpp` и `omni-desktop` по тегам `v*`.
  - **11.2 Tauri Auto-Updater** - автоматическое обновление через GitHub Releases.
  - **11.3 Финальный пакет защиты диплома (ВГТУ / VILNIUS TECH)** - диаграммы C4, замеры задержек (C++ vs Java vs Cloud vs Local GPU) и демонстрация автономного агента в реальном времени.

---

<a id="feature-request"></a>
## Feature Request (Предложить новую функцию)

Если вы хотите предложить новую функцию, инструмент, голосовую команду или улучшение, пожалуйста, создайте Feature Request на GitHub:

- **[Создать Feature Request](https://github.com/vasavass/Omni/issues/new?template=feature_request.md)**
- [Посмотреть открытые запросы и задачи](https://github.com/vasavass/Omni/issues)
