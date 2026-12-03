import {
  BookOpen,
  Check,
  CheckCircle2,
  Cpu,
  Globe,
  Moon,
  Palette,
  RefreshCw,
  Sun,
  XCircle,
} from 'lucide-react';
import type { TranslationDict } from '../../i18n/translations';
import type {
  AccentColor,
  HardwareInfo,
  Locale,
  ServiceHealth,
  ThemeMode,
} from '../../types/omni';

interface TelemetrySettingsViewProps {
  t: TranslationDict;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  accent: AccentColor;
  onChangeAccent: (accent: AccentColor) => void;
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  closeToTray: boolean;
  onToggleCloseToTray: (enabled: boolean) => void;
  hardware: HardwareInfo;
  usedVramGb: number;
  health: ServiceHealth;
  isProbing: boolean;
  onRunProbe: () => Promise<void> | void;
  onReplayOnboarding: () => void;
}

const ACCENTS: Array<{ id: AccentColor; hex: string; displayHex: string }> = [
  { id: 'mint', hex: '#34d399', displayHex: '#34D399' },
  { id: 'orange', hex: '#f97316', displayHex: '#F97316' },
  { id: 'cobalt', hex: '#3b82f6', displayHex: '#3B82F6' },
  { id: 'mono', hex: '#94a3b8', displayHex: '#94A3B8' },
];

export function TelemetrySettingsView({
  t,
  theme,
  onChangeTheme,
  accent,
  onChangeAccent,
  locale,
  onChangeLocale,
  closeToTray,
  onToggleCloseToTray,
  hardware,
  usedVramGb,
  health,
  isProbing,
  onRunProbe,
  onReplayOnboarding,
}: TelemetrySettingsViewProps) {
  const activeHex = ACCENTS.find((a) => a.id === accent)?.displayHex || '#34D399';
  const vramBarPct = Math.min(
    100,
    Math.max(8, Math.round((usedVramGb / Math.max(1, hardware.totalVramGb)) * 100))
  );

  const accentNameMap: Record<AccentColor, string> = {
    mint: t.telemetry.accentMint,
    orange: t.telemetry.accentOrange,
    cobalt: t.telemetry.accentCobalt,
    mono: t.telemetry.accentMono,
  };

  return (
    <div className="h-full overflow-y-auto pr-1 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono text-[10.5px] font-semibold tracking-wider text-accent-ink">
            {t.telemetry.eyebrow}
          </div>
          <h1 className="text-lg font-semibold text-ink-primary mt-0.5">
            {t.telemetry.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReplayOnboarding}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-card hover:bg-muted text-xs font-medium text-ink-primary transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-accent-ink" />
            <span>{t.telemetry.replayGuide}</span>
          </button>
          <button
            type="button"
            onClick={() => void onRunProbe()}
            disabled={isProbing}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-accent hover:brightness-105 text-accent-fg text-xs font-semibold transition-all disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isProbing ? 'animate-spin' : ''}`} />
            <span>{t.telemetry.runProbe}</span>
          </button>
        </div>
      </div>

      {/* Appearance & Display Archetype Card */}
      <section className="rounded-xl border border-line bg-card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold text-ink-primary tracking-wider">
            <Palette className="w-4 h-4 text-accent-ink" />
            <span>{t.telemetry.appearanceTitle}</span>
          </div>
          <span className="font-mono text-[11px] font-semibold text-accent-ink">
            {t.telemetry.hexTarget} {activeHex}
          </span>
        </div>

        {/* SURFACE_BASE_PROFILE */}
        <div className="space-y-2">
          <div className="font-mono text-[10.5px] font-semibold tracking-wider text-ink-muted">
            {t.telemetry.surfaceProfile}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onChangeTheme('obsidian')}
              className={`flex items-center justify-between px-4 py-3 rounded-xl border text-xs font-semibold transition-colors ${
                theme === 'obsidian'
                  ? 'border-accent bg-accent/10 text-ink-primary'
                  : 'border-line bg-muted/50 text-ink-secondary hover:bg-muted'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Moon className="w-4 h-4 text-amber-400" />
                <span>{t.common.obsidianDark}</span>
              </span>
              {theme === 'obsidian' ? (
                <span className="font-mono text-[10.5px] text-accent-ink">
                  {t.telemetry.calibrated}
                </span>
              ) : (
                <Check className="w-3.5 h-3.5 text-ink-muted" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onChangeTheme('paper')}
              className={`flex items-center justify-between px-4 py-3 rounded-xl border text-xs font-semibold transition-colors ${
                theme === 'paper'
                  ? 'border-accent bg-accent/10 text-ink-primary'
                  : 'border-line bg-muted/50 text-ink-secondary hover:bg-muted'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Sun className="w-4 h-4 text-amber-500" />
                <span>{t.common.paperLight}</span>
              </span>
              {theme === 'paper' ? (
                <span className="font-mono text-[10.5px] text-accent-ink">
                  {t.telemetry.calibrated}
                </span>
              ) : (
                <Check className="w-3.5 h-3.5 text-ink-muted" />
              )}
            </button>
          </div>
        </div>

        {/* SPECTRUM_PRIMARY_ACCENT */}
        <div className="space-y-2">
          <div className="font-mono text-[10.5px] font-semibold tracking-wider text-ink-muted">
            {t.telemetry.accentTitle}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {ACCENTS.map((item) => {
              const isSelected = accent === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeAccent(item.id)}
                  className={`flex flex-col items-center justify-center gap-2 py-3.5 px-3 rounded-xl border text-xs font-semibold transition-all ${
                    isSelected
                      ? 'border-accent bg-accent/10 text-ink-primary shadow-sm'
                      : 'border-line bg-app text-ink-secondary hover:bg-muted'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full border border-black/15"
                    style={{ backgroundColor: item.hex }}
                  />
                  <span>{accentNameMap[item.id]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* INTERFACE_LOCALE & SHELL BEHAVIOR */}
        <div className="space-y-2 pt-1 border-t border-line">
          <div className="font-mono text-[10.5px] font-semibold tracking-wider text-ink-muted pt-2">
            {t.telemetry.localeTitle}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Language Switcher */}
            <div className="rounded-xl border border-line bg-app p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-ink-primary">
                <Globe className="w-4 h-4 text-accent-ink" />
                <span>{t.telemetry.languageLabel}</span>
              </div>
              <div className="flex items-center rounded-lg border border-line bg-muted p-0.5">
                <button
                  type="button"
                  onClick={() => onChangeLocale('en')}
                  className={`px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold ${
                    locale === 'en' ? 'bg-accent text-accent-fg' : 'text-ink-muted'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLocale('ru')}
                  className={`px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold ${
                    locale === 'ru' ? 'bg-accent text-accent-fg' : 'text-ink-muted'
                  }`}
                >
                  RU
                </button>
              </div>
            </div>

            {/* Close to Tray Switch */}
            <div className="rounded-xl border border-line bg-app p-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-ink-primary">
                  {t.telemetry.closeToTrayLabel}
                </div>
                <div className="text-[11px] text-ink-muted mt-0.5">
                  {t.telemetry.closeToTrayDesc}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={closeToTray}
                onClick={() => onToggleCloseToTray(!closeToTray)}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                  closeToTray ? 'bg-accent' : 'bg-line'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    closeToTray ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* HOST COMPUTING INFRASTRUCTURE (AUTO-PROBED) */}
      <section className="rounded-xl border border-line bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold text-ink-primary tracking-wider">
            <Cpu className="w-4 h-4 text-accent-ink" />
            <span>{t.telemetry.infraTitle}</span>
          </div>
          <span className="px-2.5 py-1 rounded-md border border-accent/40 bg-accent/10 font-mono text-[10px] font-semibold text-accent-ink">
            {t.telemetry.probeBadge}
          </span>
        </div>

        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="text-[15px] font-semibold text-ink-primary">
              {hardware.gpuName}
            </div>
            <div className="font-mono text-[11px] text-ink-muted break-all">
              {hardware.gpuRendererRaw || hardware.cpuName}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono text-lg font-bold text-accent-ink">
              {hardware.totalVramGb.toFixed(1)} GB
            </div>
            <div className="font-mono text-[10.5px] text-ink-muted">
              {t.telemetry.dedicatedVram}
            </div>
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-muted overflow-hidden border border-line">
          <div
            className="h-full bg-accent rounded-full transition-all"
            style={{ width: `${vramBarPct}%` }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-xl border border-line bg-app p-4 space-y-1">
            <div className="font-mono text-[10.5px] font-semibold text-ink-muted">
              {t.telemetry.cpuTitle}
            </div>
            <div className="text-[15px] font-semibold text-ink-primary">
              {hardware.cpuThreads} {t.telemetry.logicalThreads}
            </div>
            <div className="font-mono text-[11px] text-accent-ink">
              {t.telemetry.benchLabel} {hardware.probeLatencyMs ?? 12}ms ({hardware.cpuName})
            </div>
          </div>

          <div className="rounded-xl border border-line bg-app p-4 space-y-1">
            <div className="font-mono text-[10.5px] font-semibold text-ink-muted">
              {t.telemetry.ramTitle}
            </div>
            <div className="text-[15px] font-semibold text-ink-primary">
              {hardware.totalRamGb.toFixed(1)} GB {t.telemetry.totalSuffix}
            </div>
            <div className="font-mono text-[11px] text-accent-ink">
              {hardware.freeRamGb.toFixed(1)} GB Free • {t.telemetry.spilloverReady}
            </div>
          </div>
        </div>
      </section>

      {/* ENGINE HEALTH & IPC DAEMONS */}
      <section className="rounded-xl border border-line bg-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-xs font-semibold text-ink-primary tracking-wider">
            {t.telemetry.daemonsTitle}
          </div>
          <span className="font-mono text-[11px] text-accent-ink">
            {t.telemetry.daemonsSubtitle}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono">
          {[
            {
              title: t.nav.springCore,
              endpoint: '127.0.0.1:8080',
              ok: health.springBoot,
            },
            {
              title: t.nav.cppVoice,
              endpoint: '127.0.0.1:5000',
              ok: health.cppVoice,
            },
            {
              title: t.nav.ollamaDaemon,
              endpoint: '127.0.0.1:11434',
              ok: health.ollama,
            },
            {
              title: t.telemetry.hotkeyLabel,
              endpoint: t.telemetry.hotkeyStatus,
              ok: true,
            },
          ].map((daemon) => (
            <div
              key={daemon.title}
              className="rounded-xl border border-line bg-app p-3 space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-ink-muted">
                  {daemon.title}
                </span>
                {daemon.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-accent-ink" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-rose-500" />
                )}
              </div>
              <div className="text-xs font-semibold text-ink-primary truncate">
                {daemon.endpoint}
              </div>
              <div
                className={`text-[10px] font-semibold ${
                  daemon.ok ? 'text-accent-ink' : 'text-rose-500'
                }`}
              >
                {daemon.ok ? t.common.active : t.common.offline}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
