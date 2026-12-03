import { Eye, EyeOff, Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { TranslationDict } from '../../i18n/translations';
import type { CustomModelPayload, RoleKey, RuntimeType } from '../../types/omni';

interface AddCustomModelModalProps {
  t: TranslationDict;
  isOpen: boolean;
  onClose: () => void;
  onSave: (payload: CustomModelPayload) => Promise<void> | void;
}

const ALL_ROLES: RoleKey[] = ['CHAT', 'CODER', 'REASONING', 'VISION'];

const CLOUD_PRESETS = [
  { label: 'OpenAI', provider: 'openai', url: 'https://api.openai.com/v1/chat/completions' },
  { label: 'OpenRouter', provider: 'openrouter', url: 'https://openrouter.ai/api/v1/chat/completions' },
  { label: 'NVIDIA', provider: 'nvidia', url: 'https://integrate.api.nvidia.com/v1/chat/completions' },
  { label: 'Groq', provider: 'groq', url: 'https://api.groq.com/openai/v1/chat/completions' },
  {
    label: 'Gemini',
    provider: 'gemini',
    url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  },
  { label: 'Anthropic', provider: 'anthropic', url: 'https://api.anthropic.com/v1/messages' },
  { label: 'Custom', provider: 'custom', url: '' },
];

export function AddCustomModelModal({ t, isOpen, onClose, onSave }: AddCustomModelModalProps) {
  const [modelId, setModelId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [runtimeType, setRuntimeType] = useState<RuntimeType>('CLOUD');
  const [provider, setProvider] = useState('openai');
  const [baseUrl, setBaseUrl] = useState('https://api.openai.com/v1/chat/completions');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState<RoleKey[]>(['CHAT']);
  const [applyAllRoles, setApplyAllRoles] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const toggleRole = (role: RoleKey) => {
    setApplyAllRoles(false);
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleToggleAllRoles = () => {
    const next = !applyAllRoles;
    setApplyAllRoles(next);
    if (next) {
      setSelectedRoles([...ALL_ROLES]);
    }
  };

  const handleRuntimeChange = (nextRuntime: RuntimeType) => {
    setRuntimeType(nextRuntime);
    if (nextRuntime === 'LOCAL') {
      setProvider('ollama');
      setBaseUrl('http://127.0.0.1:11434');
    } else if (provider === 'ollama') {
      setProvider('openai');
      setBaseUrl('https://api.openai.com/v1/chat/completions');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!modelId.trim() || !displayName.trim()) {
      setError(t.customModal.validationRequired);
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const rolesToAssign = applyAllRoles ? [...ALL_ROLES] : selectedRoles;
      await onSave({
        modelId: modelId.trim(),
        displayName: displayName.trim(),
        provider: provider.trim() || (runtimeType === 'LOCAL' ? 'ollama' : 'custom'),
        runtimeType,
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim() || undefined,
        roles: rolesToAssign,
      });
      setModelId('');
      setDisplayName('');
      setApiKey('');
      setSelectedRoles(['CHAT']);
      setApplyAllRoles(false);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-xl rounded-xl border border-line bg-card shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 bg-sidebar">
          <div>
            <h2 className="text-base font-semibold text-ink-primary flex items-center gap-2">
              <Plus className="w-4 h-4 text-accent-ink" />
              {t.customModal.title}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">{t.customModal.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-muted transition-colors"
            aria-label={t.common.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-500 font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                1. {t.customModal.modelIdLabel} *
              </label>
              <input
                type="text"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                placeholder={t.customModal.modelIdPlaceholder}
                className="w-full rounded-lg border border-line bg-app px-3 py-2 font-mono text-xs text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                2. {t.customModal.displayNameLabel} *
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t.customModal.displayNamePlaceholder}
                className="w-full rounded-lg border border-line bg-app px-3 py-2 text-xs text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {/* 3. Runtime Type */}
          <div>
            <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
              3. {t.customModal.runtimeLabel}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleRuntimeChange('CLOUD')}
                className={`px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors ${
                  runtimeType === 'CLOUD'
                    ? 'border-accent bg-accent/15 text-accent-ink font-semibold'
                    : 'border-line bg-app text-ink-secondary hover:bg-muted'
                }`}
              >
                {t.customModal.runtimeCloud}
              </button>
              <button
                type="button"
                onClick={() => handleRuntimeChange('LOCAL')}
                className={`px-3 py-2 rounded-lg border text-xs font-medium text-left transition-colors ${
                  runtimeType === 'LOCAL'
                    ? 'border-accent bg-accent/15 text-accent-ink font-semibold'
                    : 'border-line bg-app text-ink-secondary hover:bg-muted'
                }`}
              >
                {t.customModal.runtimeLocal}
              </button>
            </div>
          </div>

          {/* 4. Provider & 5. Base URL */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                4. {t.customModal.providerLabel}
              </label>
              <input
                type="text"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                placeholder={t.customModal.providerPlaceholder}
                className="w-full rounded-lg border border-line bg-app px-3 py-2 font-mono text-xs text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
                5. {t.customModal.baseUrlLabel}
              </label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder={t.customModal.baseUrlPlaceholder}
                className="w-full rounded-lg border border-line bg-app px-3 py-2 font-mono text-xs text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {/* Quick Cloud Presets */}
          {runtimeType === 'CLOUD' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] text-ink-muted mr-1">
                {t.customModal.presetsLabel}
              </span>
              {CLOUD_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setProvider(preset.provider);
                    if (preset.url) setBaseUrl(preset.url);
                  }}
                  className={`px-2 py-0.5 rounded border font-mono text-[10px] transition-colors ${
                    provider.toLowerCase() === preset.provider
                      ? 'border-accent bg-accent/15 text-accent-ink font-semibold'
                      : 'border-line bg-muted text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}

          {/* 6. API Key */}
          <div>
            <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-ink-muted mb-1.5">
              6. {t.customModal.apiKeyLabel}{' '}
              <span className="normal-case font-normal text-ink-muted">
                {t.customModal.apiKeyOptional}
              </span>
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={t.customModal.apiKeyPlaceholder}
                className="w-full rounded-lg border border-line bg-app pl-3 pr-10 py-2 font-mono text-xs text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary"
                aria-label="Toggle API Key visibility"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* 7. Assign Immediately To */}
          <div className="rounded-xl border border-line bg-muted/40 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                7. {t.customModal.assignRolesLabel}
              </span>
              <button
                type="button"
                onClick={handleToggleAllRoles}
                className={`px-2.5 py-1 rounded-md border font-mono text-[10px] font-semibold transition-colors ${
                  applyAllRoles
                    ? 'border-accent bg-accent text-accent-fg'
                    : 'border-line bg-card text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {t.customModal.applyAllToggle}
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {ALL_ROLES.map((role) => {
                const checked = applyAllRoles || selectedRoles.includes(role);
                return (
                  <label
                    key={role}
                    className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                      checked
                        ? 'border-accent bg-accent/15 text-accent-ink'
                        : 'border-line bg-card text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRole(role)}
                      className="sr-only"
                    />
                    <span
                      className={`w-2 h-2 rounded-sm border ${
                        checked ? 'bg-accent border-accent' : 'border-ink-muted'
                      }`}
                    />
                    {role}
                  </label>
                );
              })}
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-line bg-card hover:bg-muted text-xs font-medium text-ink-secondary transition-colors"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-accent hover:brightness-105 text-accent-fg text-xs font-semibold transition-all disabled:opacity-60"
            >
              {t.customModal.submitBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
