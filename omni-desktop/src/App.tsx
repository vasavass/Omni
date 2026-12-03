import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LeftSidebar } from './components/LeftSidebar';
import { TopTitlebar } from './components/TopTitlebar';
import { AddCustomModelModal } from './components/modals/AddCustomModelModal';
import { OnboardingModal } from './components/modals/OnboardingModal';
import { AgentWorkspaceView } from './components/views/AgentWorkspaceView';
import { CapabilitiesView } from './components/views/CapabilitiesView';
import { CloudFailoverView } from './components/views/CloudFailoverView';
import { ModelArsenalView } from './components/views/ModelArsenalView';
import { TelemetrySettingsView } from './components/views/TelemetrySettingsView';
import { TRANSLATIONS } from './i18n/translations';
import {
  connectJarvisEvents,
  DEFAULT_ACTIVE_MODELS,
  DEFAULT_WHITELISTED_APPS,
  deleteWhitelistedAppApi,
  FALLBACK_CATALOG_MODELS,
  getActiveModels,
  getCatalog,
  getHardware,
  getRoutingMode,
  getWhitelistedAppsApi,
  pullModelApi,
  registerCustomModelApi,
  saveProviderKeyApi,
  saveWhitelistedAppApi,
  selectModelForAllRoles,
  selectModelForRole,
  sendJarvisCommand,
  setRoutingModeApi,
  testLaunchWhitelistedAppApi,
} from './services/api';
import {
  checkServiceHealth,
  onTauriEvent,
  probeBrowserHardware,
  setCloseToTray,
} from './services/tauriBridge';
import type {
  AccentColor,
  ActiveModelsMap,
  AppSettings,
  CatalogModel,
  CustomModelPayload,
  ExecutionStepTrace,
  HardwareInfo,
  Locale,
  ModelPullProgressEvent,
  RoleKey,
  RoutingMode,
  ServiceHealth,
  ThemeMode,
  ViewId,
  VoiceLang,
} from './types/omni';

const STORAGE_KEYS = {
  SETTINGS: 'omni_settings_v2',
  ONBOARDING_DONE: 'omni_onboarding_done',
  CUSTOM_MODELS: 'omni_custom_models',
  ACTIVE_MODELS: 'omni_active_models',
  ROUTING_MODE: 'omni_routing_mode',
  PROVIDER_KEYS: 'omni_provider_keys',
  WHITELIST_APPS: 'omni_whitelist_apps',
} as const;

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'obsidian',
  accent: 'mint',
  locale: 'en',
  voiceLang: 'EN',
  closeToTray: true,
  socketTimeoutMs: 8000,
};

const INITIAL_TRACES: ExecutionStepTrace[] = [
  {
    id: 'sample-user-1',
    kind: 'user',
    timestamp: '14:02:11.890',
    operatorText:
      'Open Notepad and generate a clean Python Snake game, then verify execution status.',
  },
  {
    id: 'sample-step-1',
    kind: 'step',
    timestamp: '14:02:11.908',
    stepNumber: '01',
    title: 'Application Dispatch & Process Launch',
    latencyMs: 18,
    status: 'ok',
    reason:
      'User requested Notepad and Python game synthesis. Executing OPEN_APP strategy first before clipboard injection.',
    toolCall: 'AppLauncherStrategy action="OPEN_APP" query="notepad"',
    toolResult: 'Success=true | Message=Successfully launched app: notepad.exe',
  },
  {
    id: 'sample-step-2',
    kind: 'step',
    timestamp: '14:02:12.548',
    stepNumber: '02',
    title: 'Code Synthesis & SystemClipboard Robot Paste',
    latencyMs: 640,
    status: 'ok',
    reason:
      'Synthesized standalone Python curses/tkinter Snake loop using active CODER engine and verified focus on Notepad window.',
    toolCall: 'ClipboardRobotStrategy action="PASTE_BUFFER" bytes=2148',
    toolResult: 'Success=true | Buffer flushed to active HWND (notepad.exe)',
  },
];

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function nowTimeStamp(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const ms = String(d.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readJsonStorage<Partial<AppSettings>>(STORAGE_KEYS.SETTINGS, {}),
  }));

  const [activeView, setActiveView] = useState<ViewId>('workspace');
  const [routingMode, setRoutingMode] = useState<RoutingMode>(() =>
    readJsonStorage<RoutingMode>(STORAGE_KEYS.ROUTING_MODE, 'HYBRID_AUTO')
  );
  const [activeModels, setActiveModels] = useState<ActiveModelsMap>(() => ({
    ...DEFAULT_ACTIVE_MODELS,
    ...readJsonStorage<Partial<ActiveModelsMap>>(STORAGE_KEYS.ACTIVE_MODELS, {}),
  }));
  const [baseCatalog, setBaseCatalog] = useState<CatalogModel[]>(FALLBACK_CATALOG_MODELS);
  const [customModels, setCustomModels] = useState<CatalogModel[]>(() =>
    readJsonStorage<CatalogModel[]>(STORAGE_KEYS.CUSTOM_MODELS, [])
  );
  const [providerKeys, setProviderKeys] = useState<Record<string, string>>(() =>
    readJsonStorage<Record<string, string>>(STORAGE_KEYS.PROVIDER_KEYS, {})
  );
  const [whitelistedApps, setWhitelistedApps] = useState<Record<string, string>>(() =>
    readJsonStorage<Record<string, string>>(STORAGE_KEYS.WHITELIST_APPS, DEFAULT_WHITELISTED_APPS)
  );
  const [pullProgress, setPullProgress] = useState<ModelPullProgressEvent | null>(null);

  const [hardware, setHardware] = useState<HardwareInfo>(() => probeBrowserHardware());
  const [health, setHealth] = useState<ServiceHealth>({
    springBoot: false,
    cppVoice: false,
    ollama: false,
    lastCheckedAt: Date.now(),
  });
  const [isScanning, setIsScanning] = useState(false);

  const [traces, setTraces] = useState<ExecutionStepTrace[]>(INITIAL_TRACES);
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(
    () => localStorage.getItem(STORAGE_KEYS.ONBOARDING_DONE) !== 'true'
  );

  const commandInputRef = useRef<HTMLInputElement | null>(null);
  const stepCounterRef = useRef(3);

  const t = TRANSLATIONS[settings.locale];

  // Apply theme & accent CSS tokens cleanly to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    document.documentElement.setAttribute('data-accent', settings.accent);
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  }, [settings]);

  // Keep Rust close-to-tray behavior synchronized
  useEffect(() => {
    void setCloseToTray(settings.closeToTray);
  }, [settings.closeToTray]);

  // Unified catalog = remote/fallback models + persisted custom models (deduped by modelId)
  const unifiedCatalog = useMemo(() => {
    const map = new Map<string, CatalogModel>();
    for (const model of baseCatalog) {
      map.set(model.modelId, model);
    }
    for (const custom of customModels) {
      map.set(custom.modelId, { ...custom, isCustom: true });
    }
    return Array.from(map.values());
  }, [baseCatalog, customModels]);

  // Calculate active local VRAM footprint from currently selected local models
  const usedVramGb = useMemo(() => {
    const uniqueActive = new Set(Object.values(activeModels));
    let total = 0;
    for (const modelId of uniqueActive) {
      const match = unifiedCatalog.find((m) => m.modelId === modelId);
      if (match && match.runtimeType !== 'CLOUD') {
        total += match.requiredVramGb || 0;
      }
    }
    return Number(Math.min(hardware.totalVramGb, total).toFixed(1));
  }, [activeModels, unifiedCatalog, hardware.totalVramGb]);

  const pollHealth = useCallback(async () => {
    const [springBoot, cppVoice, ollama] = await Promise.all([
      checkServiceHealth('127.0.0.1', 8080),
      checkServiceHealth('127.0.0.1', 5000),
      checkServiceHealth('127.0.0.1', 11434),
    ]);
    setHealth({
      springBoot,
      cppVoice,
      ollama,
      lastCheckedAt: Date.now(),
    });
    return { springBoot, cppVoice, ollama };
  }, []);

  const syncFromBackend = useCallback(async () => {
    const fallbackHw = probeBrowserHardware();
    try {
      const [hwRes, catRes, activeRes, modeRes, appsRes] = await Promise.allSettled([
        getHardware(),
        getCatalog(),
        getActiveModels(),
        getRoutingMode(),
        getWhitelistedAppsApi(),
      ]);

      if (hwRes.status === 'fulfilled') {
        setHardware({
          ...fallbackHw,
          ...hwRes.value,
          probeLatencyMs: fallbackHw.probeLatencyMs,
        });
      } else {
        setHardware(fallbackHw);
      }

      if (catRes.status === 'fulfilled' && Array.isArray(catRes.value) && catRes.value.length > 0) {
        setBaseCatalog(catRes.value);
      }

      if (activeRes.status === 'fulfilled') {
        setActiveModels(activeRes.value);
        localStorage.setItem(STORAGE_KEYS.ACTIVE_MODELS, JSON.stringify(activeRes.value));
      }

      if (modeRes.status === 'fulfilled') {
        setRoutingMode(modeRes.value);
        localStorage.setItem(STORAGE_KEYS.ROUTING_MODE, JSON.stringify(modeRes.value));
      }

      if (appsRes.status === 'fulfilled' && appsRes.value && Object.keys(appsRes.value).length > 0) {
        setWhitelistedApps(appsRes.value);
        localStorage.setItem(STORAGE_KEYS.WHITELIST_APPS, JSON.stringify(appsRes.value));
      }
    } catch {
      setHardware(fallbackHw);
    }
  }, []);

  const handleScanPc = useCallback(async () => {
    setIsScanning(true);
    try {
      const status = await pollHealth();
      if (status.springBoot) {
        await syncFromBackend();
      } else {
        setHardware(probeBrowserHardware());
      }
    } finally {
      setIsScanning(false);
    }
  }, [pollHealth, syncFromBackend]);

  // Initial probe + 5s Rust IPC polling interval
  useEffect(() => {
    void handleScanPc();
    const timer = window.setInterval(() => {
      void pollHealth();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [handleScanPc, pollHealth]);

  // Sync metadata whenever Spring Boot Core comes online
  useEffect(() => {
    if (health.springBoot) {
      void syncFromBackend();
    }
  }, [health.springBoot, syncFromBackend]);

  // Live SSE stream while Spring Boot Core is active
  useEffect(() => {
    if (!health.springBoot) return;
    const disconnect = connectJarvisEvents((payload, eventType) => {
      if (eventType === 'MODEL_PULL_PROGRESS') {
        const ev: ModelPullProgressEvent = {
          modelId: String(payload.modelId ?? ''),
          status: String(payload.status ?? 'downloading'),
          percent: Number(payload.percent ?? -1),
          completed: Number(payload.completed ?? 0),
          total: Number(payload.total ?? 0),
          done: Boolean(payload.done),
          error: typeof payload.error === 'string' ? payload.error : undefined,
        };
        setPullProgress(ev);
        if (ev.done && !ev.error) {
          void syncFromBackend();
        }
        return;
      }

      if (eventType === 'USER_PROMPT' && typeof payload.text === 'string') {
        setTraces((prev) => [
          ...prev,
          {
            id: `usr-sse-${Date.now()}`,
            kind: 'user',
            timestamp: nowTimeStamp(),
            operatorText: payload.text as string,
          },
        ]);
        return;
      }

      const stepNum = String(stepCounterRef.current++).padStart(2, '0');
      const title =
        typeof payload.action === 'string'
          ? `ReAct Step: ${payload.action}`
          : eventType === 'FINAL_ANSWER'
          ? 'Jarvis Vocal Response'
          : eventType === 'WAKE'
          ? 'Wake Signal (__WAKE__)'
          : typeof payload.title === 'string'
          ? payload.title
          : 'Live ReAct Telemetry';
      const reason =
        typeof payload.speech === 'string' && payload.speech.length > 0
          ? payload.speech
          : typeof payload.reason === 'string'
          ? payload.reason
          : typeof payload.message === 'string'
          ? payload.message
          : JSON.stringify(payload);
      setTraces((prev) => [
        ...prev,
        {
          id: `sse-${Date.now()}-${stepNum}`,
          kind: 'step',
          timestamp: nowTimeStamp(),
          stepNumber: stepNum,
          title,
          latencyMs: typeof payload.latencyMs === 'number' ? payload.latencyMs : 14,
          status: payload.toolSuccess === false ? 'error' : 'ok',
          reason,
          toolCall:
            typeof payload.action === 'string'
              ? `action="${payload.action}" query="${String(payload.query ?? '')}"`
              : typeof payload.toolCall === 'string'
              ? payload.toolCall
              : undefined,
          toolResult:
            typeof payload.toolMessage === 'string' && payload.toolMessage.length > 0
              ? payload.toolMessage
              : typeof payload.result === 'string'
              ? payload.result
              : undefined,
        },
      ]);
    });
    return disconnect;
  }, [health.springBoot, syncFromBackend]);

  // Global keyboard shortcuts: Ctrl+1..5 and '/'
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.shiftKey && !e.altKey) {
        if (e.key === '1') {
          e.preventDefault();
          setActiveView('workspace');
        } else if (e.key === '2') {
          e.preventDefault();
          setActiveView('capabilities');
        } else if (e.key === '3') {
          e.preventDefault();
          setActiveView('arsenal');
        } else if (e.key === '4') {
          e.preventDefault();
          setActiveView('cloud');
        } else if (e.key === '5') {
          e.preventDefault();
          setActiveView('telemetry');
        }
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        setActiveView('workspace');
        window.requestAnimationFrame(() => commandInputRef.current?.focus());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleWakeInterrupt = useCallback(async () => {
    const ts = nowTimeStamp();
    try {
      await sendJarvisCommand('__WAKE__');
      setTraces((prev) => [
        ...prev,
        {
          id: `wake-${Date.now()}`,
          kind: 'system',
          timestamp: ts,
          toolResult: t.workspace.wakeSent,
        },
      ]);
    } catch {
      setTraces((prev) => [
        ...prev,
        {
          id: `wake-offline-${Date.now()}`,
          kind: 'system',
          timestamp: ts,
          toolResult: t.workspace.wakeOffline,
        },
      ]);
    }
  }, [t.workspace.wakeOffline, t.workspace.wakeSent]);

  // Listen to native Tauri Tray + Alt+Space global hotkey events
  useEffect(() => {
    let unlistenFocus: (() => void) | undefined;
    let unlistenWake: (() => void) | undefined;

    void onTauriEvent('omni://focus-command', () => {
      setActiveView('workspace');
      window.requestAnimationFrame(() => commandInputRef.current?.focus());
    }).then((fn) => {
      unlistenFocus = fn;
    });

    void onTauriEvent('omni://wake-jarvis', () => {
      setActiveView('workspace');
      void handleWakeInterrupt();
    }).then((fn) => {
      unlistenWake = fn;
    });

    return () => {
      unlistenFocus?.();
      unlistenWake?.();
    };
  }, [handleWakeInterrupt]);

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleChangeRoutingMode = async (mode: RoutingMode) => {
    setRoutingMode(mode);
    localStorage.setItem(STORAGE_KEYS.ROUTING_MODE, JSON.stringify(mode));
    try {
      await setRoutingModeApi(mode);
    } catch {
      // Offline graceful fallback
    }
  };

  const handleSelectRoleModel = async (role: RoleKey, modelId: string) => {
    setActiveModels((prev) => {
      const next = { ...prev, [role]: modelId };
      localStorage.setItem(STORAGE_KEYS.ACTIVE_MODELS, JSON.stringify(next));
      return next;
    });
    try {
      await selectModelForRole(role, modelId);
    } catch {
      // Offline graceful fallback
    }
  };

  const handleSelectAllRoles = async (modelId: string) => {
    const next: ActiveModelsMap = {
      CHAT: modelId,
      CODER: modelId,
      REASONING: modelId,
      VISION: modelId,
    };
    setActiveModels(next);
    localStorage.setItem(STORAGE_KEYS.ACTIVE_MODELS, JSON.stringify(next));
    try {
      await selectModelForAllRoles(modelId);
    } catch {
      // Offline graceful fallback
    }
  };

  const handleSaveCustomModel = async (payload: CustomModelPayload) => {
    const primaryRole: RoleKey = payload.roles[0] || 'CHAT';
    const newEntry: CatalogModel = {
      modelId: payload.modelId,
      displayName: payload.displayName,
      role: primaryRole,
      tier: payload.runtimeType === 'CLOUD' ? 'Cloud Custom' : 'Local Custom',
      provider: payload.provider,
      runtimeType: payload.runtimeType,
      baseUrl: payload.baseUrl,
      diskSizeGb: 0,
      requiredVramGb: payload.runtimeType === 'CLOUD' ? 0 : 4.5,
      requiredRamGb: payload.runtimeType === 'CLOUD' ? 0 : 8.0,
      expectedSpeed: payload.runtimeType === 'CLOUD' ? 'Cloud API' : 'Local GPU',
      description: `Custom ${payload.runtimeType} endpoint via ${payload.provider}${
        payload.baseUrl ? ` (${payload.baseUrl})` : ''
      }`,
      hardwareStatus: 'CUSTOM READY',
      installed: true,
      isCustom: true,
    };

    setCustomModels((prev) => {
      const filtered = prev.filter((m) => m.modelId !== newEntry.modelId);
      const next = [newEntry, ...filtered];
      localStorage.setItem(STORAGE_KEYS.CUSTOM_MODELS, JSON.stringify(next));
      return next;
    });

    if (payload.apiKey) {
      const updatedKeys = { ...providerKeys, [payload.provider]: payload.apiKey };
      setProviderKeys(updatedKeys);
      localStorage.setItem(STORAGE_KEYS.PROVIDER_KEYS, JSON.stringify(updatedKeys));
      try {
        await saveProviderKeyApi(payload.provider, payload.apiKey);
      } catch {
        // Ignore offline error
      }
    }

    if (payload.roles.length === 4) {
      await handleSelectAllRoles(payload.modelId);
    } else {
      for (const role of payload.roles) {
        await handleSelectRoleModel(role, payload.modelId);
      }
    }

    await registerCustomModelApi(payload);
  };

  const handleDeleteCustomModel = (modelId: string) => {
    setCustomModels((prev) => {
      const next = prev.filter((m) => m.modelId !== modelId);
      localStorage.setItem(STORAGE_KEYS.CUSTOM_MODELS, JSON.stringify(next));
      return next;
    });
  };

  const handleSaveProviderKey = async (provider: string, apiKey: string): Promise<boolean> => {
    const next = { ...providerKeys, [provider]: apiKey };
    setProviderKeys(next);
    localStorage.setItem(STORAGE_KEYS.PROVIDER_KEYS, JSON.stringify(next));
    try {
      await saveProviderKeyApi(provider, apiKey);
      return true;
    } catch {
      return false;
    }
  };

  const handleSaveWhitelistedApp = async (alias: string, path: string) => {
    const next = { ...whitelistedApps, [alias]: path };
    setWhitelistedApps(next);
    localStorage.setItem(STORAGE_KEYS.WHITELIST_APPS, JSON.stringify(next));
    try {
      const synced = await saveWhitelistedAppApi(alias, path);
      setWhitelistedApps(synced);
      localStorage.setItem(STORAGE_KEYS.WHITELIST_APPS, JSON.stringify(synced));
    } catch {
      // Saved locally until backend comes online
    }
  };

  const handleDeleteWhitelistedApp = async (alias: string) => {
    const next = { ...whitelistedApps };
    delete next[alias];
    setWhitelistedApps(next);
    localStorage.setItem(STORAGE_KEYS.WHITELIST_APPS, JSON.stringify(next));
    try {
      const synced = await deleteWhitelistedAppApi(alias);
      setWhitelistedApps(synced);
      localStorage.setItem(STORAGE_KEYS.WHITELIST_APPS, JSON.stringify(synced));
    } catch {
      // Deleted locally
    }
  };

  const handleTestLaunchWhitelistedApp = async (alias: string): Promise<boolean> => {
    try {
      await testLaunchWhitelistedAppApi(alias);
      return true;
    } catch {
      return false;
    }
  };

  const handleStartModelPull = async (
    modelId: string,
    displayName?: string
  ): Promise<string | null> => {
    try {
      const res = await pullModelApi(modelId, displayName);
      setPullProgress({
        modelId: res.modelId || modelId,
        status: 'starting',
        percent: 0,
        completed: 0,
        total: 0,
        done: false,
      });
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : 'Failed to start download';
    }
  };

  const handleRunCommand = async (text: string) => {
    const ts = nowTimeStamp();
    setTraces((prev) => [
      ...prev,
      {
        id: `usr-${Date.now()}`,
        kind: 'user',
        timestamp: ts,
        operatorText: text,
      },
    ]);

    const stepNum = String(stepCounterRef.current++).padStart(2, '0');
    const started = performance.now();
    try {
      const res = await sendJarvisCommand(text);
      const elapsed = Math.max(1, Math.round(performance.now() - started));
      const resText =
        typeof res === 'string'
          ? res
          : res && typeof res === 'object' && Object.keys(res).length > 0
          ? JSON.stringify(res)
          : t.workspace.commandDispatched;

      setTraces((prev) => [
        ...prev,
        {
          id: `step-${Date.now()}`,
          kind: 'step',
          timestamp: nowTimeStamp(),
          stepNumber: stepNum,
          title: 'Jarvis Core Command Dispatch',
          latencyMs: elapsed,
          status: 'ok',
          reason: `Dispatched command to Spring Boot Core using ${activeModels.CHAT} (${routingMode}).`,
          toolCall: `POST /api/jarvis/command text=${JSON.stringify(text)}`,
          toolResult: resText,
        },
      ]);
    } catch {
      const elapsed = Math.max(1, Math.round(performance.now() - started));
      setTraces((prev) => [
        ...prev,
        {
          id: `step-off-${Date.now()}`,
          kind: 'step',
          timestamp: nowTimeStamp(),
          stepNumber: stepNum,
          title: 'Local Queue Fallback (Core :8080 Offline)',
          latencyMs: elapsed,
          status: 'error',
          reason: t.workspace.commandOfflineNotice,
          toolCall: `POST http://127.0.0.1:8080/api/jarvis/command`,
          toolResult: 'Connection refused on 127.0.0.1:8080',
        },
      ]);
    }
  };

  const completeOnboarding = () => {
    localStorage.setItem(STORAGE_KEYS.ONBOARDING_DONE, 'true');
    setIsOnboardingOpen(false);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-app text-ink-primary overflow-hidden">
      <TopTitlebar
        t={t}
        routingMode={routingMode}
        onChangeRoutingMode={(m) => void handleChangeRoutingMode(m)}
        hardware={hardware}
        usedVramGb={usedVramGb}
        locale={settings.locale}
        onChangeLocale={(locale: Locale) => updateSettings({ locale })}
        theme={settings.theme}
        onToggleTheme={() =>
          updateSettings({
            theme: settings.theme === 'obsidian' ? 'paper' : 'obsidian',
          })
        }
        isScanning={isScanning}
        onScanPc={() => void handleScanPc()}
      />

      <div className="flex flex-1 min-h-0">
        <LeftSidebar
          t={t}
          activeView={activeView}
          onSelectView={setActiveView}
          health={health}
        />

        <main className="flex-1 min-w-0 min-h-0 p-4 overflow-hidden">
          {activeView === 'workspace' && (
            <AgentWorkspaceView
              t={t}
              activeChatModel={activeModels.CHAT}
              health={health}
              voiceLang={settings.voiceLang}
              onChangeVoiceLang={(voiceLang: VoiceLang) => updateSettings({ voiceLang })}
              traces={traces}
              onRunCommand={handleRunCommand}
              onWakeInterrupt={handleWakeInterrupt}
              onClearTraces={() => setTraces([])}
              onResetSampleTraces={() => setTraces(INITIAL_TRACES)}
              commandInputRef={commandInputRef}
            />
          )}

          {activeView === 'capabilities' && (
            <CapabilitiesView
              locale={settings.locale}
              whitelistedApps={whitelistedApps}
              onSaveApp={handleSaveWhitelistedApp}
              onDeleteApp={handleDeleteWhitelistedApp}
              onTestLaunchApp={handleTestLaunchWhitelistedApp}
              onRunExampleCommand={async (cmd) => {
                if (cmd === '__WAKE__') {
                  await handleWakeInterrupt();
                } else {
                  setActiveView('workspace');
                  await handleRunCommand(cmd);
                }
              }}
              pullProgress={pullProgress}
              onStartModelPull={handleStartModelPull}
            />
          )}

          {activeView === 'arsenal' && (
            <ModelArsenalView
              t={t}
              catalog={unifiedCatalog}
              activeModels={activeModels}
              hardware={hardware}
              onSelectRoleModel={handleSelectRoleModel}
              onSelectAllRoles={handleSelectAllRoles}
              onOpenAddCustomModal={() => setIsCustomModalOpen(true)}
              onDeleteCustomModel={handleDeleteCustomModel}
            />
          )}

          {activeView === 'cloud' && (
            <CloudFailoverView
              t={t}
              hardware={hardware}
              socketTimeoutMs={settings.socketTimeoutMs}
              onChangeSocketTimeout={(socketTimeoutMs) =>
                updateSettings({ socketTimeoutMs })
              }
              providerKeys={providerKeys}
              onSaveProviderKey={handleSaveProviderKey}
              onOpenAddCustomModal={() => setIsCustomModalOpen(true)}
            />
          )}

          {activeView === 'telemetry' && (
            <TelemetrySettingsView
              t={t}
              theme={settings.theme}
              onChangeTheme={(theme: ThemeMode) => updateSettings({ theme })}
              accent={settings.accent}
              onChangeAccent={(accent: AccentColor) => updateSettings({ accent })}
              locale={settings.locale}
              onChangeLocale={(locale: Locale) => updateSettings({ locale })}
              closeToTray={settings.closeToTray}
              onToggleCloseToTray={(closeToTray) => updateSettings({ closeToTray })}
              hardware={hardware}
              usedVramGb={usedVramGb}
              health={health}
              isProbing={isScanning}
              onRunProbe={handleScanPc}
              onReplayOnboarding={() => setIsOnboardingOpen(true)}
            />
          )}
        </main>
      </div>

      {/* Add Custom Model Modal */}
      <AddCustomModelModal
        t={t}
        isOpen={isCustomModalOpen}
        onClose={() => setIsCustomModalOpen(false)}
        onSave={handleSaveCustomModel}
      />

      {/* First-Run / Replay Interactive Onboarding Wizard */}
      <OnboardingModal
        t={t}
        isOpen={isOnboardingOpen}
        locale={settings.locale}
        onChangeLocale={(locale: Locale) => updateSettings({ locale })}
        theme={settings.theme}
        onChangeTheme={(theme: ThemeMode) => updateSettings({ theme })}
        accent={settings.accent}
        onChangeAccent={(accent: AccentColor) => updateSettings({ accent })}
        health={health}
        hardware={hardware}
        onRecheck={handleScanPc}
        onComplete={completeOnboarding}
      />
    </div>
  );
}

export default App;
