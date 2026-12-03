import { Check, Eye, EyeOff, Plus, Save, Zap } from 'lucide-react';
import { useState } from 'react';
import type { TranslationDict } from '../../i18n/translations';
import type { HardwareInfo } from '../../types/omni';

interface CloudFailoverViewProps {
  t: TranslationDict;
  hardware: HardwareInfo;
  socketTimeoutMs: number;
  onChangeSocketTimeout: (ms: number) => void;
  providerKeys: Record<string, string>;
  onSaveProviderKey: (provider: string, apiKey: string) => Promise<boolean>;
  onOpenAddCustomModal: () => void;
}

interface ProviderVaultEntry {
  id: string;
  name: string;
  badge: string;
  endpoint: string;
}

const VAULT_PROVIDERS: ProviderVaultEntry[] = [
  {
    id: 'nvidia',
    name: 'NVIDIA NIM Cloud',
    badge: 'FREE 552B / 550B',
    endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions',
  },
  {
    id: 'groq',
    name: 'Groq Cloud LPU',
    badge: '800 TOKENS/SEC',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter Supercluster',
    badge: 'MULTI-MODEL',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
  },
  {
    id: 'openai',
    name: 'OpenAI API',
    badge: 'BYOK',
    endpoint: 'https://api.openai.com/v1/chat/completions',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    badge: 'BYOK',
    endpoint: 'https://api.anthropic.com/v1/messages',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    badge: 'BYOK',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  },
];

export function CloudFailoverView({
  t,
  hardware,
  socketTimeoutMs,
  onChangeSocketTimeout,
  providerKeys,
  onSaveProviderKey,
  onOpenAddCustomModal,
}: CloudFailoverViewProps) {
  const [activeCascadeIndex, setActiveCascadeIndex] = useState(0);
  const [draftKeys, setDraftKeys] = useState<Record<string, string>>(() => ({
    ...providerKeys,
  }));
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [savedNotice, setSavedNotice] = useState<Record<string, string>>({});

  const shortGpu = hardware.gpuName
    .replace(/^AMD\s+Radeon\s+/i, '')
    .replace(/^NVIDIA\s+GeForce\s+/i, '')
    .trim();

  const cascadeNodes = [
    {
      tag: t.cloud.node1Tag,
      statusOk: '200 OK',
      title: t.cloud.node1Title,
      model: 'deepseek-ai/deepseek-v4.1-flash',
      meta: t.cloud.node1Meta,
    },
    {
      tag: t.cloud.node2Tag,
      statusOk: t.common.standby,
      title: t.cloud.node2Title,
      model: 'nvidia/llama-3.1-nemotron-ultra-253b',
      meta: t.cloud.node2Meta,
    },
    {
      tag: t.cloud.node3Tag,
      statusOk: '800 t/s',
      title: t.cloud.node3Title,
      model: 'llama-3.3-70b-versatile',
      meta: t.cloud.node3Meta,
    },
    {
      tag: t.cloud.node4Tag,
      statusOk: '127.0.0.1',
      title: `${t.cloud.node4Title} (${shortGpu})`,
      model: 'qwen3:4b / qwen2.5-coder:7b',
      meta: t.cloud.node4Meta,
    },
  ];

  const handleSimulateFailover = () => {
    setActiveCascadeIndex((prev) => (prev + 1) % cascadeNodes.length);
  };

  const handleResetChain = () => {
    setActiveCascadeIndex(0);
  };

  const handleSaveKey = async (providerId: string) => {
    const val = (draftKeys[providerId] || '').trim();
    const synced = await onSaveProviderKey(providerId, val);
    setSavedNotice((prev) => ({
      ...prev,
      [providerId]: synced ? t.cloud.keySaved : t.cloud.keySavedLocal,
    }));
    window.setTimeout(() => {
      setSavedNotice((prev) => {
        const copy = { ...prev };
        delete copy[providerId];
        return copy;
      });
    }, 2800);
  };

  return (
    <div className="h-full overflow-y-auto pr-1 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono text-[10.5px] font-semibold tracking-wider text-accent-ink">
            {t.cloud.eyebrow}
          </div>
          <h1 className="text-lg font-semibold text-ink-primary mt-0.5">{t.cloud.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSimulateFailover}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-card hover:bg-muted text-xs font-medium text-ink-primary transition-colors"
          >
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>{t.cloud.simulateBtn}</span>
          </button>
          <button
            type="button"
            onClick={handleResetChain}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent hover:brightness-105 text-accent-fg text-xs font-semibold transition-all"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{t.cloud.resetBtn}</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddCustomModal}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-accent/40 bg-accent/10 hover:bg-accent/20 font-mono text-[11px] font-semibold text-accent-ink transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.common.addCustomModel.replace(/^\+\s*/, '')}</span>
          </button>
        </div>
      </div>

      {/* Execution Sequence (Priority Cascade) */}
      <section className="rounded-xl border border-line bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-ink-primary">
            {t.cloud.sequenceTitle}
          </h2>
          <span className="px-2.5 py-1 rounded-md border border-line bg-muted font-mono text-[10.5px] font-medium text-ink-secondary">
            {t.cloud.noCapBadge}
          </span>
        </div>

        {/* Socket Read Timeout Slider */}
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-mono text-[11px] font-semibold text-ink-muted">
            {t.cloud.timeoutLabel}
          </span>
          <input
            type="range"
            min={2000}
            max={30000}
            step={500}
            value={socketTimeoutMs}
            onChange={(e) => onChangeSocketTimeout(Number(e.target.value))}
            className="omni-slider flex-1 max-w-xs"
          />
          <span className="font-mono text-xs font-semibold text-accent-ink">
            {socketTimeoutMs}ms
          </span>
        </div>

        {/* 4 Priority Cascade Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {cascadeNodes.map((node, index) => {
            const isActive = index === activeCascadeIndex;
            const isFailedOver = index < activeCascadeIndex;

            return (
              <div
                key={node.tag}
                className={`rounded-xl border bg-app p-3.5 space-y-2.5 transition-all ${
                  isActive
                    ? 'border-accent border-l-[3px] shadow-sm'
                    : isFailedOver
                    ? 'border-rose-500/40 opacity-75'
                    : 'border-line'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded border font-mono text-[10px] font-semibold ${
                      isActive
                        ? 'border-accent/40 bg-accent/10 text-accent-ink'
                        : 'border-line bg-muted text-ink-muted'
                    }`}
                  >
                    {node.tag}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold ${
                      isFailedOver
                        ? 'text-rose-500'
                        : isActive
                        ? 'text-accent-ink'
                        : 'text-ink-muted'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isFailedOver
                          ? 'bg-rose-500'
                          : isActive
                          ? 'bg-accent'
                          : 'bg-ink-muted/60'
                      }`}
                    />
                    {isFailedOver
                      ? t.cloud.rateLimited
                      : isActive
                      ? t.cloud.activeNode
                      : node.statusOk}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-[13px] font-semibold text-ink-primary">
                    {node.title}
                  </div>
                  <div className="font-mono text-[11px] text-ink-muted truncate">
                    {node.model}
                  </div>
                </div>

                <div className="font-mono text-[11px] text-ink-secondary pt-1 border-t border-line/60">
                  {node.meta}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Supercluster Vault & BYOK */}
      <section className="rounded-xl border border-line bg-card p-5 space-y-4">
        <div>
          <h2 className="text-[15px] font-semibold text-ink-primary">{t.cloud.vaultTitle}</h2>
          <p className="text-xs text-ink-muted mt-0.5">{t.cloud.vaultDesc}</p>
        </div>

        <div className="space-y-2.5">
          {VAULT_PROVIDERS.map((prov) => {
            const val = draftKeys[prov.id] ?? '';
            const isShown = Boolean(revealed[prov.id]);
            const notice = savedNotice[prov.id];

            return (
              <div
                key={prov.id}
                className="rounded-xl border border-line bg-app p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-ink-primary">
                      {prov.name}
                    </span>
                    <span className="px-2 py-0.5 rounded border border-accent/40 bg-accent/10 font-mono text-[10px] font-semibold text-accent-ink">
                      {prov.badge}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-ink-muted truncate">
                    {prov.endpoint}
                  </div>
                  {notice && (
                    <div className="font-mono text-[10.5px] text-accent-ink">{notice}</div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="relative">
                    <input
                      type={isShown ? 'text' : 'password'}
                      value={val}
                      onChange={(e) =>
                        setDraftKeys((prev) => ({ ...prev, [prov.id]: e.target.value }))
                      }
                      placeholder={t.cloud.keyPlaceholder}
                      className="w-56 sm:w-64 h-9 rounded-lg border border-line bg-card pl-3 pr-9 font-mono text-xs text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setRevealed((prev) => ({ ...prev, [prov.id]: !prev[prov.id] }))
                      }
                      aria-label={`Toggle ${prov.name} key visibility`}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary"
                    >
                      {isShown ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSaveKey(prov.id)}
                    className="h-9 px-3 rounded-lg bg-accent hover:brightness-105 text-accent-fg text-xs font-semibold flex items-center gap-1.5 transition-all"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{t.common.save}</span>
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
