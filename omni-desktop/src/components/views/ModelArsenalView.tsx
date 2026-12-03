import {
  ArrowLeftRight,
  Brain,
  Code2,
  Eye,
  MessageSquare,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { TranslationDict } from '../../i18n/translations';
import type { ActiveModelsMap, CatalogModel, HardwareInfo, RoleKey } from '../../types/omni';

interface ModelArsenalViewProps {
  t: TranslationDict;
  catalog: CatalogModel[];
  activeModels: ActiveModelsMap;
  hardware: HardwareInfo;
  onSelectRoleModel: (role: RoleKey, modelId: string) => Promise<void>;
  onSelectAllRoles: (modelId: string) => Promise<void>;
  onOpenAddCustomModal: () => void;
  onDeleteCustomModel: (modelId: string) => void;
}

const ROLES: RoleKey[] = ['CHAT', 'CODER', 'REASONING', 'VISION'];

const ROLE_META: Record<
  RoleKey,
  { Icon: typeof MessageSquare; onlineLabelKey: 'online' | 'connected' }
> = {
  CHAT: { Icon: MessageSquare, onlineLabelKey: 'online' },
  CODER: { Icon: Code2, onlineLabelKey: 'online' },
  REASONING: { Icon: Brain, onlineLabelKey: 'online' },
  VISION: { Icon: Eye, onlineLabelKey: 'connected' },
};

type CatalogFilter = 'all' | 'cloud' | 'local' | 'custom';

export function ModelArsenalView({
  t,
  catalog,
  activeModels,
  hardware,
  onSelectRoleModel,
  onSelectAllRoles,
  onOpenAddCustomModal,
  onDeleteCustomModel,
}: ModelArsenalViewProps) {
  const [globalTarget, setGlobalTarget] = useState<string>(
    activeModels.CHAT || catalog[0]?.modelId || ''
  );
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [syncNotice, setSyncNotice] = useState('');

  const counts = useMemo(() => {
    const cloud = catalog.filter(
      (m) => m.runtimeType === 'CLOUD' || m.tier.toLowerCase().includes('cloud')
    ).length;
    const local = catalog.filter(
      (m) => m.runtimeType !== 'CLOUD' && !m.tier.toLowerCase().includes('cloud')
    ).length;
    const custom = catalog.filter((m) => m.isCustom).length;
    return { all: catalog.length, cloud, local, custom };
  }, [catalog]);

  const filteredCatalog = useMemo(() => {
    return catalog.filter((m) => {
      const isCloud = m.runtimeType === 'CLOUD' || m.tier.toLowerCase().includes('cloud');
      if (filter === 'cloud' && !isCloud) return false;
      if (filter === 'local' && isCloud) return false;
      if (filter === 'custom' && !m.isCustom) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          m.modelId.toLowerCase().includes(q) ||
          m.displayName.toLowerCase().includes(q) ||
          (m.provider || '').toLowerCase().includes(q) ||
          m.role.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalog, filter, searchQuery]);

  const findModel = (id: string) => catalog.find((m) => m.modelId === id);

  const handleApplyAll = async (modelId: string) => {
    if (!modelId) return;
    await onSelectAllRoles(modelId);
    setSyncNotice(`${modelId} → CHAT, CODER, REASONING, VISION`);
    window.setTimeout(() => setSyncNotice(''), 3000);
  };

  return (
    <div className="h-full overflow-y-auto pr-1 space-y-5">
      {/* Global Override Matrix Card */}
      <section className="rounded-xl border border-line bg-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[15px] font-semibold text-ink-primary">
              {t.arsenal.overrideTitle}
            </h1>
            <span className="px-2 py-0.5 rounded-md border border-accent/40 bg-accent/10 font-mono text-[10px] font-semibold text-accent-ink">
              {t.arsenal.overrideBadge}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenAddCustomModal}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-accent/40 bg-accent/10 hover:bg-accent/20 font-mono text-[11px] font-semibold text-accent-ink transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.common.addCustomModel.replace(/^\+\s*/, '')}</span>
          </button>
        </div>

        <p className="text-xs text-ink-secondary">{t.arsenal.overrideDesc}</p>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-[11px] font-semibold text-ink-muted">
            {t.arsenal.targetLabel}
          </span>
          <select
            value={globalTarget}
            onChange={(e) => setGlobalTarget(e.target.value)}
            className="flex-1 min-w-[260px] h-9 rounded-lg border border-line bg-app px-3 text-xs font-medium text-ink-primary focus:border-accent focus:outline-none"
          >
            {catalog.map((m) => (
              <option key={m.modelId} value={m.modelId}>
                {m.displayName} [{m.provider || m.tier}] ({m.modelId})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void handleApplyAll(globalTarget)}
            className="h-9 px-3.5 rounded-lg bg-accent hover:brightness-105 text-accent-fg text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>{t.arsenal.applyAllBtn}</span>
          </button>
        </div>

        {syncNotice && (
          <div className="font-mono text-[11px] text-accent-ink">{syncNotice}</div>
        )}
      </section>

      {/* // 01 ACTIVE DISPATCH — Orchestration Roles (2x2 Grid) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-accent-ink">
              {t.arsenal.section01}
            </span>
            <h2 className="text-[14px] font-semibold text-ink-primary">
              {t.arsenal.section01Title}
            </h2>
          </div>
          <span className="font-mono text-[10px] font-semibold text-accent-ink">
            • {t.arsenal.convergence}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {ROLES.map((role) => {
            const { Icon, onlineLabelKey } = ROLE_META[role];
            const currentId = activeModels[role];
            const modelInfo = findModel(currentId);
            const isCloud =
              modelInfo?.runtimeType === 'CLOUD' ||
              modelInfo?.tier.toLowerCase().includes('cloud') ||
              currentId.includes('/');
            const vramRequired = isCloud ? 0 : modelInfo?.requiredVramGb ?? 5.5;
            const vramPct = Math.min(
              100,
              Math.round((vramRequired / Math.max(1, hardware.totalVramGb)) * 100)
            );

            return (
              <div
                key={role}
                className="rounded-xl border border-line bg-card p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-ink-muted">
                    <Icon className="w-3.5 h-3.5 text-ink-secondary" />
                    <span>
                      {t.arsenal.rolePrefix} {role}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-accent/40 bg-accent/10 font-mono text-[10px] font-semibold text-accent-ink">
                    <span className="w-1.5 h-1.5 rounded-full bg-accent" />
                    {t.common[onlineLabelKey]}
                  </span>
                </div>

                <div className="space-y-1">
                  <div
                    className="text-[14px] font-semibold text-ink-primary truncate"
                    title={currentId}
                  >
                    {currentId}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-ink-muted">
                      {modelInfo?.provider || (isCloud ? 'Cloud API' : 'Ollama Local')}
                    </span>
                    <select
                      aria-label={`${role} model selector`}
                      value={currentId}
                      onChange={(e) => void onSelectRoleModel(role, e.target.value)}
                      className="max-w-[165px] rounded-md border border-line bg-muted px-2 py-0.5 font-mono text-[10px] text-ink-secondary focus:border-accent focus:outline-none"
                    >
                      {catalog.map((opt) => (
                        <option key={opt.modelId} value={opt.modelId}>
                          {opt.displayName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="rounded-lg border border-line bg-muted px-3 py-2 space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[10.5px]">
                    <span className="text-ink-muted font-semibold">
                      {t.arsenal.vramUsage}
                    </span>
                    <span className="font-semibold text-accent-ink">
                      {isCloud
                        ? t.arsenal.cloudZeroVram
                        : `${vramRequired.toFixed(1)} / ${hardware.totalVramGb.toFixed(1)} GB`}
                    </span>
                  </div>
                  {!isCloud && (
                    <div className="h-1 w-full rounded-full bg-line overflow-hidden">
                      <div
                        className="h-full bg-accent rounded-full transition-all"
                        style={{ width: `${vramPct}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* // 02 ENGINE REPOSITORY — Unified Model Catalog */}
      <section className="rounded-xl border border-line bg-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] font-semibold text-accent-ink">
                {t.arsenal.section02}
              </span>
              <span className="text-xs text-ink-muted">• {t.arsenal.catalogSub}</span>
            </div>
            <h2 className="text-[15px] font-semibold text-ink-primary mt-0.5">
              {t.arsenal.catalogTitle} ({counts.all})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `${t.arsenal.filterAll} (${counts.all})` },
                { id: 'cloud', label: `${t.arsenal.filterCloud} (${counts.cloud})` },
                { id: 'local', label: `${t.arsenal.filterLocal} (${counts.local})` },
                { id: 'custom', label: `${t.arsenal.filterCustom} (${counts.custom})` },
              ] as Array<{ id: CatalogFilter; label: string }>
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilter(pill.id)}
                className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] font-semibold transition-colors ${
                  filter === pill.id
                    ? 'border-accent bg-accent text-accent-fg'
                    : 'border-line bg-muted text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {pill.label}
              </button>
            ))}

            <button
              type="button"
              onClick={onOpenAddCustomModal}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-accent/40 bg-accent/10 hover:bg-accent/20 font-mono text-[11px] font-semibold text-accent-ink transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.common.addCustomModel.replace(/^\+\s*/, '')}</span>
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.arsenal.searchPlaceholder}
            className="w-full h-9 rounded-lg border border-line bg-app pl-9 pr-3 text-xs text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>

        {/* Unrestricted Universal Role Catalog Rows */}
        <div className="space-y-2.5">
          {filteredCatalog.length === 0 ? (
            <div className="rounded-lg border border-line bg-muted/40 p-6 text-center text-xs text-ink-muted">
              {t.arsenal.emptyCatalog}
            </div>
          ) : (
            filteredCatalog.map((model) => {
              const isCloud =
                model.runtimeType === 'CLOUD' ||
                model.tier.toLowerCase().includes('cloud');
              const assignedRoles = ROLES.filter(
                (r) => activeModels[r] === model.modelId
              );

              return (
                <div
                  key={model.modelId}
                  className="rounded-xl border border-line bg-app p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:border-accent/40 transition-colors"
                >
                  {/* Left: Identity & Telemetry */}
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-semibold text-ink-primary">
                        {model.displayName}
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted truncate">
                        {model.modelId}
                      </span>
                      {model.isCustom && (
                        <span className="px-1.5 py-0.5 rounded bg-accent/15 border border-accent/40 font-mono text-[9.5px] font-semibold text-accent-ink">
                          {t.common.customBadge}
                        </span>
                      )}
                      <span className="px-1.5 py-0.5 rounded border border-line bg-muted font-mono text-[9.5px] font-medium text-ink-secondary">
                        {isCloud ? t.common.cloudBadge : t.common.localBadge} •{' '}
                        {model.provider || model.tier}
                      </span>
                      <span className="px-1.5 py-0.5 rounded border border-line bg-muted font-mono text-[9.5px] text-accent-ink">
                        {model.expectedSpeed}
                      </span>
                      {!isCloud && model.requiredVramGb > 0 && (
                        <span className="font-mono text-[10px] text-ink-muted">
                          VRAM {model.requiredVramGb}GB • Disk {model.diskSizeGb}GB
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-secondary line-clamp-1">
                      {model.description}
                    </p>
                  </div>

                  {/* Right: Unrestricted Role Assignment Matrix + Use for All + Custom Delete */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <span className="font-mono text-[10px] text-ink-muted mr-0.5 hidden sm:inline">
                      {t.arsenal.assignRoleHint}
                    </span>
                    {ROLES.map((role) => {
                      const isAssigned = assignedRoles.includes(role);
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => void onSelectRoleModel(role, model.modelId)}
                          className={`px-2 py-1 rounded-md border font-mono text-[10px] font-semibold transition-colors ${
                            isAssigned
                              ? 'border-accent bg-accent text-accent-fg'
                              : 'border-line bg-card text-ink-secondary hover:border-accent/50 hover:text-ink-primary'
                          }`}
                        >
                          {role}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => void handleApplyAll(model.modelId)}
                      className="px-2.5 py-1 rounded-md border border-accent/40 bg-accent/10 hover:bg-accent/20 font-mono text-[10px] font-semibold text-accent-ink transition-colors ml-1"
                    >
                      {t.arsenal.useForAll}
                    </button>

                    {model.isCustom && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomModel(model.modelId)}
                        title={t.common.delete}
                        aria-label={`${t.common.delete} ${model.displayName}`}
                        className="p-1.5 rounded-md border border-line bg-card text-ink-muted hover:text-rose-500 hover:border-rose-500/40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
