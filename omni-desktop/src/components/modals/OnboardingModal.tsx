import {
  CheckCircle2,
  Cpu,
  Globe,
  Mic,
  Moon,
  RefreshCw,
  Rocket,
  Shield,
  Sun,
  Terminal,
  X,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import type { TranslationDict } from '../../i18n/translations';
import type {
  AccentColor,
  HardwareInfo,
  Locale,
  ServiceHealth,
  ThemeMode,
} from '../../types/omni';

interface OnboardingModalProps {
  t: TranslationDict;
  isOpen: boolean;
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  accent: AccentColor;
  onChangeAccent: (accent: AccentColor) => void;
  health: ServiceHealth;
  hardware: HardwareInfo;
  onRecheck: () => Promise<void> | void;
  onComplete: () => void;
}

const ACCENT_OPTIONS: Array<{ id: AccentColor; hex: string }> = [
  { id: 'mint', hex: '#34d399' },
  { id: 'orange', hex: '#f97316' },
  { id: 'cobalt', hex: '#3b82f6' },
  { id: 'mono', hex: '#94a3b8' },
];

export function OnboardingModal({
  t,
  isOpen,
  locale,
  onChangeLocale,
  theme,
  onChangeTheme,
  accent,
  onChangeAccent,
  health,
  hardware,
  onRecheck,
  onComplete,
}: OnboardingModalProps) {
  const [step, setStep] = useState(1);
  const [checking, setChecking] = useState(false);

  if (!isOpen) return null;

  const accentLabels: Record<AccentColor, string> = {
    mint: t.telemetry.accentMint,
    orange: t.telemetry.accentOrange,
    cobalt: t.telemetry.accentCobalt,
    mono: t.telemetry.accentMono,
  };

  const handleRecheck = async () => {
    setChecking(true);
    try {
      await onRecheck();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-2xl rounded-xl border border-line bg-card shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-line bg-sidebar px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded bg-accent/15 border border-accent/40 font-mono text-[10px] font-semibold text-accent-ink">
              {t.onboarding.stepPrefix} {step} {t.onboarding.of} 4
            </span>
            <span className="font-mono text-[11px] font-semibold text-ink-muted tracking-wider">
              {t.onboarding.badge}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Step 1+ quick language switcher */}
            <div className="flex items-center rounded-md border border-line bg-muted p-0.5">
              <button
                type="button"
                onClick={() => onChangeLocale('en')}
                className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold ${
                  locale === 'en' ? 'bg-accent text-accent-fg' : 'text-ink-muted'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => onChangeLocale('ru')}
                className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold ${
                  locale === 'ru' ? 'bg-accent text-accent-fg' : 'text-ink-muted'
                }`}
              >
                RU
              </button>
            </div>
            <button
              type="button"
              onClick={onComplete}
              className="p-1 rounded text-ink-muted hover:text-ink-primary hover:bg-muted"
              title={t.onboarding.skip}
              aria-label={t.common.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Step Progress Bar */}
        <div className="grid grid-cols-4 gap-1 px-5 pt-3 bg-card">
          {[1, 2, 3, 4].map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setStep(idx)}
              className={`h-1.5 rounded-full transition-colors ${
                idx <= step ? 'bg-accent' : 'bg-line'
              }`}
              aria-label={`${t.onboarding.stepPrefix} ${idx}`}
            />
          ))}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {step === 1 && (
            <>
              <div>
                <h2 className="text-lg font-semibold text-ink-primary">
                  {t.onboarding.step1Title}
                </h2>
                <p className="text-xs text-ink-secondary mt-1">{t.onboarding.step1Desc}</p>
              </div>

              {/* Language Picker */}
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-accent-ink" />
                  {t.onboarding.step1LangLabel}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onChangeLocale('en')}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                      locale === 'en'
                        ? 'border-accent bg-accent/15 text-accent-ink'
                        : 'border-line bg-app text-ink-secondary hover:bg-muted'
                    }`}
                  >
                    <span>English (EN)</span>
                    {locale === 'en' && <CheckCircle2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLocale('ru')}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                      locale === 'ru'
                        ? 'border-accent bg-accent/15 text-accent-ink'
                        : 'border-line bg-app text-ink-secondary hover:bg-muted'
                    }`}
                  >
                    <span>Русский (RU)</span>
                    {locale === 'ru' && <CheckCircle2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Theme Picker */}
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  {t.onboarding.step1ThemeLabel}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onChangeTheme('obsidian')}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                      theme === 'obsidian'
                        ? 'border-accent bg-accent/15 text-accent-ink'
                        : 'border-line bg-app text-ink-secondary hover:bg-muted'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Moon className="w-4 h-4 text-amber-400" />
                      {t.common.obsidianDark}
                    </span>
                    {theme === 'obsidian' && <CheckCircle2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTheme('paper')}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                      theme === 'paper'
                        ? 'border-accent bg-accent/15 text-accent-ink'
                        : 'border-line bg-app text-ink-secondary hover:bg-muted'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Sun className="w-4 h-4 text-amber-500" />
                      {t.common.paperLight}
                    </span>
                    {theme === 'paper' && <CheckCircle2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Accent Picker */}
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  {t.onboarding.step1AccentLabel}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {ACCENT_OPTIONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChangeAccent(item.id)}
                      className={`flex items-center justify-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors ${
                        accent === item.id
                          ? 'border-accent bg-accent/15 text-ink-primary font-semibold'
                          : 'border-line bg-app text-ink-secondary hover:bg-muted'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: item.hex }}
                      />
                      <span>{accentLabels[item.id]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <h2 className="text-lg font-semibold text-ink-primary">
                  {t.onboarding.step2Title}
                </h2>
                <p className="text-xs text-ink-secondary mt-1">{t.onboarding.step2Desc}</p>
              </div>
              <div className="space-y-2.5">
                <div className="rounded-xl border border-line bg-app p-3.5 flex gap-3">
                  <Mic className="w-5 h-5 text-accent-ink shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-ink-primary">
                      {t.onboarding.step2Card1Title}
                    </div>
                    <p className="text-xs text-ink-secondary mt-1">
                      {t.onboarding.step2Card1Body}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-line bg-app p-3.5 flex gap-3">
                  <Rocket className="w-5 h-5 text-accent-ink shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-ink-primary">
                      {t.onboarding.step2Card2Title}
                    </div>
                    <p className="text-xs text-ink-secondary mt-1">
                      {t.onboarding.step2Card2Body}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-line bg-app p-3.5 flex gap-3">
                  <Terminal className="w-5 h-5 text-accent-ink shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-ink-primary">
                      {t.onboarding.step2Card3Title}
                    </div>
                    <p className="text-xs text-ink-secondary mt-1">
                      {t.onboarding.step2Card3Body}
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <h2 className="text-lg font-semibold text-ink-primary">
                  {t.onboarding.step3Title}
                </h2>
                <p className="text-xs text-ink-secondary mt-1">{t.onboarding.step3Desc}</p>
              </div>
              <div className="space-y-2.5">
                <div className="rounded-xl border border-line bg-app p-3.5 flex gap-3">
                  <Shield className="w-5 h-5 text-accent-ink shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-ink-primary">
                      {t.onboarding.step3Card1Title}
                    </div>
                    <p className="text-xs text-ink-secondary mt-1">
                      {t.onboarding.step3Card1Body}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-line bg-app p-3.5 flex gap-3">
                  <Cpu className="w-5 h-5 text-accent-ink shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-ink-primary">
                      {t.onboarding.step3Card2Title}
                    </div>
                    <p className="text-xs text-ink-secondary mt-1">
                      {t.onboarding.step3Card2Body}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-line bg-app p-3.5 flex gap-3">
                  <Globe className="w-5 h-5 text-accent-ink shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-ink-primary">
                      {t.onboarding.step3Card3Title}
                    </div>
                    <p className="text-xs text-ink-secondary mt-1">
                      {t.onboarding.step3Card3Body}
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-ink-primary">
                    {t.onboarding.step4Title}
                  </h2>
                  <p className="text-xs text-ink-secondary mt-1">{t.onboarding.step4Desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRecheck()}
                  disabled={checking}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-line bg-muted hover:bg-app font-mono text-[11px] font-semibold text-ink-primary shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                  {t.onboarding.recheckBtn}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    label: t.nav.springCore,
                    port: '127.0.0.1:8080',
                    ok: health.springBoot,
                  },
                  {
                    label: t.nav.cppVoice,
                    port: '127.0.0.1:5000',
                    ok: health.cppVoice,
                  },
                  {
                    label: t.nav.ollamaDaemon,
                    port: '127.0.0.1:11434',
                    ok: health.ollama,
                  },
                ].map((svc) => (
                  <div
                    key={svc.port}
                    className="rounded-xl border border-line bg-app p-3 space-y-1.5 font-mono"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold text-ink-muted">
                        {svc.label}
                      </span>
                      {svc.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-accent-ink" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-500" />
                      )}
                    </div>
                    <div className="text-xs font-semibold text-ink-primary">{svc.port}</div>
                    <div
                      className={`text-[10px] font-semibold ${
                        svc.ok ? 'text-accent-ink' : 'text-rose-500'
                      }`}
                    >
                      {svc.ok ? t.common.active : t.common.offline}
                    </div>
                  </div>
                ))}
              </div>

              {/* Hardware Summary */}
              <div className="rounded-xl border border-line bg-app p-3.5 space-y-1.5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  {t.onboarding.hwSummary}
                </div>
                <div className="text-xs font-semibold text-ink-primary">{hardware.gpuName}</div>
                <div className="font-mono text-[11px] text-ink-secondary">
                  VRAM: {hardware.totalVramGb.toFixed(1)} GB • CPU: {hardware.cpuThreads}{' '}
                  {t.telemetry.logicalThreads} • RAM: {hardware.totalRamGb.toFixed(1)} GB
                </div>
              </div>

              <p className="text-[11px] text-ink-muted">{t.onboarding.readyHint}</p>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-line bg-sidebar px-5 py-3.5">
          <button
            type="button"
            onClick={onComplete}
            className="text-xs font-medium text-ink-muted hover:text-ink-primary"
          >
            {t.onboarding.skip}
          </button>

          <div className="flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="px-3.5 py-1.5 rounded-lg border border-line bg-card hover:bg-muted text-xs font-medium text-ink-primary"
              >
                {t.onboarding.back}
              </button>
            )}
            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(4, s + 1))}
                className="px-4 py-1.5 rounded-lg bg-accent hover:brightness-105 text-accent-fg text-xs font-semibold"
              >
                {t.onboarding.next}
              </button>
            ) : (
              <button
                type="button"
                onClick={onComplete}
                className="px-4 py-1.5 rounded-lg bg-accent hover:brightness-105 text-accent-fg text-xs font-semibold flex items-center gap-1.5"
              >
                <Rocket className="w-3.5 h-3.5" />
                {t.onboarding.startOmni}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
