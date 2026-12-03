import {
  AppWindow,
  Code2,
  Download,
  FileText,
  FolderOpen,
  Globe,
  Mic,
  Play,
  Plus,
  Presentation,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import { pickExecutableFile } from '../../services/tauriBridge';
import type { Locale, ModelPullProgressEvent } from '../../types/omni';

interface CapabilitiesViewProps {
  locale: Locale;
  whitelistedApps: Record<string, string>;
  onSaveApp: (alias: string, path: string) => Promise<void>;
  onDeleteApp: (alias: string) => Promise<void>;
  onTestLaunchApp: (alias: string) => Promise<boolean>;
  onRunExampleCommand: (commandText: string) => Promise<void>;
  pullProgress: ModelPullProgressEvent | null;
  onStartModelPull: (modelId: string, displayName?: string) => Promise<string | null>;
}

interface AppPreset {
  alias: string;
  label: string;
  path: string;
}

const APP_PRESETS: AppPreset[] = [
  { alias: 'notepad', label: 'Notepad', path: 'notepad.exe' },
  { alias: 'calculator', label: 'Calculator', path: 'calc.exe' },
  { alias: 'explorer', label: 'Explorer', path: 'explorer.exe' },
  { alias: 'paint', label: 'Paint', path: 'mspaint.exe' },
  { alias: 'taskmgr', label: 'Task Manager', path: 'taskmgr.exe' },
  { alias: 'cmd', label: 'CMD', path: 'cmd.exe' },
  {
    alias: 'chrome',
    label: 'Google Chrome',
    path: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  },
  {
    alias: 'vscode',
    label: 'VS Code',
    path: 'code.exe',
  },
  {
    alias: 'steam',
    label: 'Steam',
    path: 'C:/Program Files (x86)/Steam/steam.exe',
  },
];

export function CapabilitiesView({
  locale,
  whitelistedApps,
  onSaveApp,
  onDeleteApp,
  onTestLaunchApp,
  onRunExampleCommand,
  pullProgress,
  onStartModelPull,
}: CapabilitiesViewProps) {
  const isRu = locale === 'ru';

  const [aliasInput, setAliasInput] = useState('');
  const [pathInput, setPathInput] = useState('');
  const [appStatusMsg, setAppStatusMsg] = useState('');

  const [pullModelInput, setPullModelInput] = useState('');
  const [pullDisplayInput, setPullDisplayInput] = useState('');
  const [pullErrorMsg, setPullErrorMsg] = useState('');

  const handleBrowseExe = async () => {
    const selected = await pickExecutableFile();
    if (!selected) return;
    setPathInput(selected);
    if (!aliasInput.trim()) {
      const fileName = selected.split(/[\\/]/).pop() || '';
      const base = fileName.replace(/\.(exe|bat|cmd)$/i, '').toLowerCase();
      if (base) {
        setAliasInput(base);
      }
    }
  };

  const handleAddApp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAlias = aliasInput.trim().toLowerCase();
    const cleanPath = pathInput.trim().replace(/^["']+|["']+$/g, '');
    if (!cleanAlias || !cleanPath) return;

    await onSaveApp(cleanAlias, cleanPath);
    setAliasInput('');
    setPathInput('');
    setAppStatusMsg(
      isRu
        ? `Алиас «${cleanAlias}» сохранён в Whitelist (%APPDATA%\\OMNI\\user-settings.json)`
        : `Alias "${cleanAlias}" saved to Whitelist (%APPDATA%\\OMNI\\user-settings.json)`
    );
    window.setTimeout(() => setAppStatusMsg(''), 3500);
  };

  const handleTestApp = async (alias: string) => {
    const ok = await onTestLaunchApp(alias);
    setAppStatusMsg(
      ok
        ? isRu
          ? `Запущено приложение: ${alias}`
          : `Launched application: ${alias}`
        : isRu
        ? `Не удалось запустить «${alias}» — проверьте путь к .exe`
        : `Failed to launch "${alias}" — verify the .exe path`
    );
    window.setTimeout(() => setAppStatusMsg(''), 3500);
  };

  const handlePullSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pullModelInput.trim()) return;
    setPullErrorMsg('');
    const err = await onStartModelPull(pullModelInput.trim(), pullDisplayInput.trim() || undefined);
    if (err) {
      setPullErrorMsg(err);
    } else {
      setPullModelInput('');
      setPullDisplayInput('');
    }
  };

  const capabilityCards = [
    {
      code: 'OPEN_APP • FAST-PATH 4ms',
      Icon: AppWindow,
      title: isRu ? 'Мгновенный запуск программ (Whitelist)' : 'Instant Whitelist App Launcher',
      desc: isRu
        ? 'Запускает любые программы из твоего белого списка ниже за ~4 мс напрямую по голосу или тексту — даже без ожидания LLM. Поддерживает русские и английские названия.'
        : 'Launches any program from your Whitelist below in ~4 ms by voice or text with zero LLM latency. Supports natural English & Russian aliases.',
      examples: isRu
        ? ['«Hey Jarvis, open notepad»', '«Джарвис, открой калькулятор»', '«Open explorer»']
        : ['"Hey Jarvis, open notepad"', '"Open calculator"', '"Launch explorer"'],
      demoCmd: isRu ? 'Открой блокнот' : 'Open notepad',
    },
    {
      code: 'GENERATE + COPY • ROBOT PASTE',
      Icon: Code2,
      title: isRu ? 'Генерация кода и авто-вставка (Ctrl+V)' : 'AI Code Synthesis & Robot Paste',
      desc: isRu
        ? 'Открывает выбранный редактор (например, Notepad или VS Code), генерирует код через роль CODER, кладёт его в буфер обмена и сам печатает Ctrl+V в окно.'
        : 'Opens a target editor (e.g., Notepad or VS Code), synthesizes code with your CODER model, copies it to clipboard, and injects Ctrl+V automatically.',
      examples: isRu
        ? [
            '«Open Notepad and write a Python Snake game»',
            '«Скопируй в буфер шаблон Dockerfile для Java»',
          ]
        : [
            '"Open Notepad and write a Python Snake game"',
            '"Copy a clean Java Dockerfile to clipboard"',
          ],
      demoCmd: isRu
        ? 'Open notepad and write a clean Python Fibonacci script'
        : 'Open notepad and write a clean Python Fibonacci script',
    },
    {
      code: 'GENERATE_DOC & GENERATE_PPTX',
      Icon: FileText,
      title: isRu ? 'Генерация документов Word (.docx) и презентаций (.pptx)' : 'Word (.docx) & PowerPoint (.pptx) Reports',
      desc: isRu
        ? 'Пишет полноценные структурированные отчёты Word и слайд-шоу PowerPoint через Apache POI в %APPDATA%\\OMNI и сразу открывает готовый файл на экране.'
        : 'Generates structured Word documents and multi-slide PowerPoint decks via Apache POI and automatically opens the file on your desktop.',
      examples: isRu
        ? [
            '«Сделай презентацию PowerPoint про квантовые компьютеры»',
            '«Напиши отчёт в Word про микросервисы Spring Boot»',
          ]
        : [
            '"Create a PowerPoint presentation about cybersecurity"',
            '"Write a Word report about Spring Boot architecture"',
          ],
      demoCmd: isRu
        ? 'Create a short Word document about artificial intelligence'
        : 'Create a short Word document about artificial intelligence',
    },
    {
      code: 'SYSTEM_CMD • NIRCMD & POWERSHELL',
      Icon: Volume2,
      title: isRu ? 'Управление системой, громкостью и окнами' : 'OS Audio & Window Control',
      desc: isRu
        ? 'Управляет системной громкостью Windows (0–100% через встроенный NirCmd), выключает звук (MUTE), сворачивает все окна рабочего стола или разворачивает их обратно.'
        : 'Sets exact Windows system volume (0–100% via bundled NirCmd), toggles MUTE, minimizes all desktop windows, or restores them.',
      examples: isRu
        ? ['«Поставь громкость на 40 процентов»', '«Сверни все окна»', '«Выключи звук»']
        : ['"Set volume to 40 percent"', '"Minimize all windows"', '"Maximize all windows"'],
      demoCmd: isRu ? 'Set volume to 50 percent' : 'Set volume to 50 percent',
    },
    {
      code: 'SEARCH & PLAY_FIRST',
      Icon: Globe,
      title: isRu ? 'Поиск в Google / YouTube / Spotify и авто-плей' : 'Web Search & Instant YouTube / Spotify Play',
      desc: isRu
        ? 'Открывает результаты поиска в Google, YouTube или Spotify, а по команде PLAY_FIRST сразу включает первый найденный видеоролик или трек на YouTube.'
        : 'Searches Google, YouTube, or Spotify in your default browser, or immediately plays the top matching YouTube track/video via PLAY_FIRST.',
      examples: isRu
        ? [
            '«Включи первый трек Linkin Park Numb на YouTube»',
            '«Найди в Google документацию Tauri v2»',
            '«Найди Daft Punk в Spotify»',
          ]
        : [
            '"Play first Linkin Park Numb on YouTube"',
            '"Search Google for Tauri v2 documentation"',
            '"Search Daft Punk on Spotify"',
          ],
      demoCmd: 'Search Google for Spring Boot 4 release notes',
    },
    {
      code: 'C++ VOICE • WAKE + BARGE-IN',
      Icon: Mic,
      title: isRu ? 'Голосовой движок (RU / EN / LT) и перебивание' : 'Multilingual Voice Engine (EN / RU / LT) & Barge-In',
      desc: isRu
        ? 'Офлайн активация по фразе «Hey Jarvis» (короткий HUD-сигнал, 5.6 сек на старт фразы, без эха). Распознаёт и отвечает голосом на русском, английском и литовском. Стоп-слова («Стоп», «Замолчи», «Jarvis stop») мгновенно глушат речь.'
        : 'Offline "Hey Jarvis" wake word with crisp HUD chime, 5.6s listen window, echo guard, 3-language Whisper STT + Piper TTS (EN/RU/LT), stop-words, and Alt+Space hotkey.',
      examples: isRu
        ? ['Скажи: «Hey Jarvis» → дождись короткого сигнала → говори команду', 'Скажи «Стоп» чтобы перебить', 'Нажми Alt + Space из любого окна']
        : ['Say "Hey Jarvis" → hear short HUD chime → speak naturally', 'Say "Jarvis stop" to interrupt', 'Press Alt + Space anywhere'],
      demoCmd: '__WAKE__',
    },
  ];

  const appEntries = Object.entries(whitelistedApps);

  return (
    <div className="h-full overflow-y-auto pr-1 space-y-5">
      {/* 01. APPLICATION WHITELIST CONTROL PANEL */}
      <section className="rounded-xl border border-line bg-card p-4 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-accent-ink" />
              <h1 className="text-[15px] font-semibold text-ink-primary">
                {isRu
                  ? 'Белый список приложений (App Whitelist)'
                  : 'Application Whitelist Control'}
              </h1>
              <span className="px-2 py-0.5 rounded-md border border-accent/40 bg-accent/10 font-mono text-[10px] font-semibold text-accent-ink">
                {appEntries.length} {isRu ? 'РАЗРЕШЕНО' : 'ALLOWED'}
              </span>
            </div>
            <p className="text-[12px] text-ink-secondary mt-1">
              {isRu
                ? 'Ради безопасности Джарвис запускает только программы из этого списка. Добавь сюда любую свою программу (Telegram, Discord, Steam, игры, IDE) — и сразу сможешь открывать её голосом: «Hey Jarvis, open <алиас>».'
                : 'For OS safety, Jarvis only launches programs listed here. Add any app or game (.exe) with a short voice alias and launch it immediately by saying "Hey Jarvis, open <alias>".'}
            </p>
          </div>
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[10px] text-ink-muted uppercase mr-1">
            {isRu ? 'Быстрые шаблоны:' : 'Quick Presets:'}
          </span>
          {APP_PRESETS.map((preset) => (
            <button
              key={preset.alias}
              type="button"
              onClick={() => {
                setAliasInput(preset.alias);
                setPathInput(preset.path);
              }}
              className="px-2 py-1 rounded-md border border-line bg-muted hover:border-accent/50 hover:text-accent-ink font-mono text-[11px] text-ink-secondary transition-colors"
            >
              + {preset.label}
            </button>
          ))}
        </div>

        {/* Add / Update Whitelist Form */}
        <form onSubmit={(e) => void handleAddApp(e)} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-3">
            <label className="block font-mono text-[10px] text-ink-muted uppercase mb-1">
              {isRu ? 'Голосовой алиас (имя)' : 'Voice Alias'}
            </label>
            <input
              type="text"
              value={aliasInput}
              onChange={(e) => setAliasInput(e.target.value)}
              placeholder={isRu ? 'напр., telegram, steam, obs' : 'e.g., telegram, steam, obs'}
              className="w-full px-3 py-2 rounded-lg border border-line bg-app text-[12px] font-mono text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-accent"
            />
          </div>

          <div className="md:col-span-6">
            <label className="block font-mono text-[10px] text-ink-muted uppercase mb-1">
              {isRu ? 'Путь к .exe файлу (или системная команда)' : 'Executable Path (.exe)'}
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={pathInput}
                onChange={(e) => setPathInput(e.target.value)}
                placeholder="C:\Users\...\Telegram.exe"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-line bg-app text-[12px] font-mono text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-accent"
              />
              <button
                type="button"
                onClick={() => void handleBrowseExe()}
                title={isRu ? 'Выбрать .exe через Проводник Windows' : 'Browse .exe in Explorer'}
                className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-lg border border-line bg-muted hover:bg-card hover:border-accent/50 text-[12px] font-medium text-ink-primary transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5 text-accent-ink" />
                <span>{isRu ? 'Обзор...' : 'Browse'}</span>
              </button>
            </div>
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={!aliasInput.trim() || !pathInput.trim()}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-accent text-accent-fg font-semibold text-[12px] hover:opacity-90 disabled:opacity-40 transition-opacity"
            >
              <Plus className="w-4 h-4" />
              <span>{isRu ? 'Добавить в Whitelist' : 'Add to Whitelist'}</span>
            </button>
          </div>
        </form>

        {appStatusMsg && (
          <div className="px-3 py-2 rounded-lg border border-accent/40 bg-accent/10 font-mono text-[11px] text-accent-ink">
            {appStatusMsg}
          </div>
        )}

        {/* Current Whitelisted Apps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {appEntries.map(([alias, exePath]) => (
            <div
              key={alias}
              className="rounded-lg border border-line bg-app p-3 flex flex-col justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded bg-accent/15 border border-accent/30 font-mono text-[12px] font-bold text-accent-ink">
                    {alias}
                  </span>
                  <span className="font-mono text-[10px] text-ink-muted truncate">
                    {isRu ? `«Открой ${alias}»` : `"Open ${alias}"`}
                  </span>
                </div>
                <div
                  className="font-mono text-[11px] text-ink-secondary truncate mt-1.5"
                  title={exePath}
                >
                  {exePath}
                </div>
              </div>

              <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-line/60">
                <button
                  type="button"
                  onClick={() => void handleTestApp(alias)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-accent/40 bg-accent/10 hover:bg-accent/20 font-mono text-[10px] font-semibold text-accent-ink transition-colors"
                >
                  <Play className="w-3 h-3" />
                  <span>{isRu ? 'Проверить' : 'Test Launch'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteApp(alias)}
                  className="flex items-center gap-1 px-2 py-1 rounded-md border border-line hover:border-rose-500/50 hover:text-rose-400 font-mono text-[10px] text-ink-muted transition-colors"
                  title={isRu ? 'Удалить из Whitelist' : 'Remove from Whitelist'}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 02. LIVE OLLAMA & HUGGING FACE MODEL DOWNLOADER */}
      <section className="rounded-xl border border-line bg-card p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Download className="w-4 h-4 text-accent-ink" />
          <h2 className="text-[14px] font-semibold text-ink-primary">
            {isRu
              ? 'Скачивание локальных моделей из Ollama и Hugging Face (GGUF)'
              : 'Stream Model Downloader — Ollama & Hugging Face (GGUF)'}
          </h2>
        </div>

        <form onSubmit={(e) => void handlePullSubmit(e)} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-6">
            <input
              type="text"
              value={pullModelInput}
              onChange={(e) => setPullModelInput(e.target.value)}
              placeholder={
                isRu
                  ? 'qwen3.5:4b или https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF:Q4_K_M'
                  : 'qwen3.5:4b or https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF:Q4_K_M'
              }
              className="w-full px-3 py-2 rounded-lg border border-line bg-app text-[12px] font-mono text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-accent"
            />
          </div>
          <div className="md:col-span-3">
            <input
              type="text"
              value={pullDisplayInput}
              onChange={(e) => setPullDisplayInput(e.target.value)}
              placeholder={isRu ? 'Имя в каталоге (опционально)' : 'Display name (optional)'}
              className="w-full px-3 py-2 rounded-lg border border-line bg-app text-[12px] text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-accent"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={!pullModelInput.trim()}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-accent/40 bg-accent/15 hover:bg-accent/25 font-mono text-[12px] font-semibold text-accent-ink disabled:opacity-40 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isRu ? '⬇ Скачать модель' : '⬇ Pull Model'}</span>
            </button>
          </div>
        </form>

        {pullErrorMsg && (
          <div className="px-3 py-2 rounded-lg border border-rose-500/40 bg-rose-500/10 font-mono text-[11px] text-rose-400">
            {pullErrorMsg}
          </div>
        )}

        {pullProgress && (
          <div className="rounded-lg border border-line bg-app p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
              <span className="font-semibold text-ink-primary truncate">{pullProgress.modelId}</span>
              <span
                className={
                  pullProgress.error
                    ? 'text-rose-400'
                    : pullProgress.done
                    ? 'text-accent-ink font-semibold'
                    : 'text-ink-secondary'
                }
              >
                {pullProgress.error
                  ? `ERROR: ${pullProgress.error}`
                  : `${pullProgress.status}${
                      pullProgress.percent >= 0 ? ` (${pullProgress.percent}%)` : ''
                    }`}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  pullProgress.error ? 'bg-rose-500' : 'bg-accent'
                }`}
                style={{
                  width: `${
                    pullProgress.error
                      ? 100
                      : pullProgress.percent >= 0
                      ? pullProgress.percent
                      : pullProgress.done
                      ? 100
                      : 15
                  }%`,
                }}
              />
            </div>
          </div>
        )}
      </section>

      {/* 03. COMPLETE J.A.R.V.I.S. CAPABILITIES SHOWCASE */}
      <section className="space-y-3 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] font-semibold tracking-widest text-accent-ink uppercase">
              {isRu ? '// ПОЛНЫЙ АРСЕНАЛ НАВЫКОВ' : '// ACTIVE SYSTEM CAPABILITIES'}
            </div>
            <h2 className="text-[15px] font-semibold text-ink-primary flex items-center gap-2 mt-0.5">
              <Sparkles className="w-4 h-4 text-accent-ink" />
              <span>
                {isRu
                  ? 'Что умеет J.A.R.V.I.S. прямо сейчас'
                  : 'Active J.A.R.V.I.S. Capabilities & OS Tools'}
              </span>
            </h2>
          </div>
          <Presentation className="w-4 h-4 text-ink-muted" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {capabilityCards.map((cap) => {
            const Icon = cap.Icon;
            return (
              <div
                key={cap.code}
                className="rounded-xl border border-line bg-card p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded border border-accent/30 bg-accent/10 font-mono text-[10px] font-semibold text-accent-ink">
                      {cap.code}
                    </span>
                    <Icon className="w-4 h-4 text-accent-ink shrink-0" />
                  </div>

                  <h3 className="text-[14px] font-semibold text-ink-primary">{cap.title}</h3>
                  <p className="text-[12px] text-ink-secondary leading-relaxed">{cap.desc}</p>

                  <div className="space-y-1 pt-1">
                    <div className="font-mono text-[10px] text-ink-muted uppercase">
                      {isRu ? 'Примеры команд:' : 'Voice / Text Examples:'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {cap.examples.map((ex) => (
                        <span
                          key={ex}
                          className="px-2 py-0.5 rounded bg-muted border border-line font-mono text-[11px] text-ink-primary"
                        >
                          {ex}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-line flex justify-end">
                  <button
                    type="button"
                    onClick={() => void onRunExampleCommand(cap.demoCmd)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-accent/40 bg-accent/10 hover:bg-accent/20 font-mono text-[11px] font-semibold text-accent-ink transition-colors"
                  >
                    <Play className="w-3 h-3" />
                    <span>{isRu ? 'Проверить в деле' : 'Run Demo'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
