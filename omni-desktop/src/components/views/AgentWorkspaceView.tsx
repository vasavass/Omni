import { Check, CornerDownLeft, Mic, Play, Radio, RotateCcw, Trash2 } from 'lucide-react';
import { type FormEvent, type RefObject, useEffect, useRef, useState } from 'react';
import type { TranslationDict } from '../../i18n/translations';
import type { ExecutionStepTrace, ServiceHealth, VoiceLang } from '../../types/omni';

interface AgentWorkspaceViewProps {
  t: TranslationDict;
  activeChatModel: string;
  health: ServiceHealth;
  voiceLang: VoiceLang;
  onChangeVoiceLang: (lang: VoiceLang) => void;
  traces: ExecutionStepTrace[];
  onRunCommand: (text: string) => Promise<void>;
  onWakeInterrupt: () => Promise<void>;
  onClearTraces: () => void;
  onResetSampleTraces: () => void;
  commandInputRef: RefObject<HTMLInputElement>;
}

export function AgentWorkspaceView({
  t,
  activeChatModel,
  health,
  voiceLang,
  onChangeVoiceLang,
  traces,
  onRunCommand,
  onWakeInterrupt,
  onClearTraces,
  onResetSampleTraces,
  commandInputRef,
}: AgentWorkspaceViewProps) {
  const [command, setCommand] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [traces.length]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = command.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setCommand('');
    try {
      await onRunCommand(trimmed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 gap-3">
      {/* Scrollable Session & ReAct Trace Feed */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3">
        {/* Session Summary Header Card */}
        <div className="rounded-xl border border-line bg-card p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-[11px] font-semibold text-ink-muted">
                {t.workspace.sessionId}
              </span>
              <h1 className="text-[15px] font-semibold text-ink-primary">
                {t.workspace.sessionTitle}
              </h1>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void onWakeInterrupt()}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-accent/40 bg-accent/10 hover:bg-accent/20 font-mono text-[11px] font-semibold text-accent-ink transition-colors"
              >
                <Radio className="w-3.5 h-3.5" />
                {t.workspace.wakeInterrupt}
              </button>
              <button
                type="button"
                onClick={traces.length === 0 ? onResetSampleTraces : onClearTraces}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-line bg-muted hover:bg-app font-mono text-[11px] text-ink-secondary transition-colors"
                title={traces.length === 0 ? t.workspace.resetSample : t.workspace.clearTrace}
              >
                {traces.length === 0 ? (
                  <>
                    <RotateCcw className="w-3 h-3" />
                    <span>{t.workspace.resetSample}</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3 h-3" />
                    <span>{t.workspace.clearTrace}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-line bg-muted font-mono text-[11px]">
              <span className="text-ink-muted">{t.workspace.brainLabel}</span>
              <span className="font-semibold text-accent-ink">{activeChatModel}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-line bg-muted font-mono text-[11px]">
              <span className="text-ink-muted">{t.workspace.tokensLabel}</span>
              <span className="font-semibold text-ink-primary">
                {t.workspace.tokensUnlimited}
              </span>
            </span>
          </div>
        </div>

        {/* Trace Cards */}
        {traces.map((item) => {
          if (item.kind === 'user') {
            return (
              <div
                key={item.id}
                className="rounded-xl border border-line bg-card p-4 space-y-1.5"
              >
                <div className="font-mono text-[11px] text-ink-muted">
                  {t.workspace.operatorLabel} {item.timestamp}
                </div>
                <div className="text-[13.5px] font-medium text-ink-primary leading-relaxed">
                  {item.operatorText}
                </div>
              </div>
            );
          }

          if (item.kind === 'system') {
            return (
              <div
                key={item.id}
                className="rounded-xl border border-line bg-muted/60 px-4 py-2.5 font-mono text-[11px] text-ink-secondary flex items-center justify-between gap-2"
              >
                <span>{item.toolResult || item.reason}</span>
                <span className="text-ink-muted shrink-0">{item.timestamp}</span>
              </div>
            );
          }

          return (
            <div
              key={item.id}
              className="rounded-xl border border-line bg-card p-4 space-y-3"
            >
              {/* Step Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2 py-0.5 rounded-md border border-accent/40 bg-accent/10 font-mono text-[11px] font-semibold text-accent-ink shrink-0">
                    {t.workspace.stepBadge} {item.stepNumber || '01'}
                  </span>
                  <h2 className="text-[13.5px] font-semibold text-ink-primary truncate">
                    {item.title}
                  </h2>
                </div>
                <div className="flex items-center gap-1 font-mono text-[11px] font-semibold text-accent-ink shrink-0">
                  <span>{item.latencyMs ?? 12}ms</span>
                  {item.status === 'error' ? (
                    <span className="text-rose-500">!</span>
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                </div>
              </div>

              {/* REASON */}
              {item.reason && (
                <div className="space-y-1">
                  <div className="font-mono text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                    {t.workspace.reasonLabel}
                  </div>
                  <p className="text-[13px] text-ink-secondary leading-relaxed">
                    {item.reason}
                  </p>
                </div>
              )}

              {/* ACT / TOOL CALL */}
              {item.toolCall && (
                <div className="space-y-1.5">
                  <div className="font-mono text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
                    {t.workspace.actLabel}
                  </div>
                  <div className="rounded-lg border border-line bg-muted px-3 py-2 flex items-center justify-between gap-3 font-mono text-[11.5px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-accent-ink shrink-0">
                        {t.workspace.toolCallLabel}
                      </span>
                      <span className="text-ink-primary truncate">{item.toolCall}</span>
                    </div>
                    <span className="text-accent-ink shrink-0">{item.latencyMs ?? 12}ms</span>
                  </div>
                </div>
              )}

              {/* ToolResult */}
              {item.toolResult && (
                <div className="font-mono text-[11.5px] text-ink-secondary pl-1 break-all">
                  ↳ [ToolResult]: {item.toolResult}
                </div>
              )}
            </div>
          );
        })}
        <div ref={feedEndRef} />
      </div>

      {/* Bottom Sticky Voice Status & Command Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 rounded-xl border border-line bg-card p-3 space-y-2.5 shadow-sm"
      >
        {/* Voice & Language Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-accent-ink">
              <span
                className={`w-2 h-2 rounded-full ${
                  health.cppVoice ? 'bg-accent' : 'bg-amber-500'
                }`}
              />
              {t.workspace.voiceEngineBadge}
            </span>
            <span className="text-ink-muted">• {t.workspace.bargeInLabel}</span>
            <button
              type="button"
              onClick={() => void onWakeInterrupt()}
              className="inline-flex items-center gap-1 text-ink-secondary hover:text-accent-ink transition-colors"
              title="POST /api/jarvis/command { text: '__WAKE__' }"
            >
              <Mic className="w-3 h-3 text-accent-ink" />
              <span>
                • {health.cppVoice ? t.workspace.vadActive : t.workspace.vadStandby}
              </span>
            </button>
          </div>

          {/* Voice STT Language Pills EN | RU | LT */}
          <div className="flex items-center gap-1">
            {(['EN', 'RU', 'LT'] as VoiceLang[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => onChangeVoiceLang(lang)}
                className={`px-2 py-0.5 rounded-md border font-mono text-[10px] font-semibold transition-colors ${
                  voiceLang === lang
                    ? 'border-accent bg-accent text-accent-fg'
                    : 'border-line bg-muted text-ink-muted hover:text-ink-primary'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        {/* Command Input Row */}
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 shrink-0 rounded-lg border border-line bg-muted flex items-center justify-center font-mono text-xs font-semibold text-ink-muted">
            /
          </div>
          <input
            ref={commandInputRef}
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder={t.workspace.placeholder}
            className="flex-1 h-9 rounded-lg border border-line bg-app px-3 text-[13px] text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting || !command.trim()}
            className="h-9 px-4 shrink-0 rounded-lg bg-accent hover:brightness-105 text-accent-fg font-semibold text-xs flex items-center gap-1.5 transition-all disabled:opacity-50"
          >
            <Play className="w-3 h-3 fill-current" />
            <span>{submitting ? t.workspace.sending : t.workspace.runBtn}</span>
            <CornerDownLeft className="w-3 h-3" />
          </button>
        </div>
      </form>
    </div>
  );
}
