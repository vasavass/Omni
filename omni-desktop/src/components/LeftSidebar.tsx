import { ArrowLeftRight, Cpu, Layers, Settings, Terminal } from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';
import type { ServiceHealth, ViewId } from '../types/omni';

interface LeftSidebarProps {
  t: TranslationDict;
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  health: ServiceHealth;
}

export function LeftSidebar({ t, activeView, onSelectView, health }: LeftSidebarProps) {
  const navItems: Array<{
    id: ViewId;
    label: string;
    shortcut: string;
    Icon: typeof Terminal;
  }> = [
    { id: 'workspace', label: t.nav.workspace, shortcut: 'Ctrl+1', Icon: Terminal },
    { id: 'capabilities', label: t.nav.capabilities, shortcut: 'Ctrl+2', Icon: Layers },
    { id: 'arsenal', label: t.nav.arsenal, shortcut: 'Ctrl+3', Icon: Cpu },
    { id: 'cloud', label: t.nav.cloud, shortcut: 'Ctrl+4', Icon: ArrowLeftRight },
    { id: 'telemetry', label: t.nav.telemetry, shortcut: 'Ctrl+5', Icon: Settings },
  ];

  return (
    <aside className="w-56 shrink-0 border-r border-line bg-sidebar flex flex-col justify-between p-3 select-none">
      {/* Top Navigation Group */}
      <div>
        <div className="px-2.5 pb-2 pt-1 font-mono text-[10px] font-semibold tracking-widest text-ink-muted uppercase">
          {t.nav.header}
        </div>
        <nav className="space-y-1">
          {navItems.map(({ id, label, shortcut, Icon }) => {
            const isActive = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectView(id)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] transition-colors ${
                  isActive
                    ? 'bg-accent text-accent-fg font-semibold shadow-sm'
                    : 'text-ink-secondary hover:bg-muted hover:text-ink-primary font-medium'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </span>
                <span
                  className={`font-mono text-[10px] shrink-0 ${
                    isActive ? 'text-accent-fg/80' : 'text-ink-muted'
                  }`}
                >
                  {shortcut}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom 5s Rust IPC Health Status Widget */}
      <div className="rounded-xl border border-line bg-card p-3 space-y-2.5 font-mono text-[11px]">
        {/* Spring Boot Core :8080 */}
        <div>
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] font-semibold tracking-wider text-ink-muted">
              {t.nav.springCore}
            </span>
            <span
              className={`flex items-center gap-1 text-[10px] font-semibold ${
                health.springBoot ? 'text-accent-ink' : 'text-rose-500'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  health.springBoot ? 'bg-accent' : 'bg-rose-500'
                }`}
              />
              {health.springBoot ? t.common.active : t.common.offline}
            </span>
          </div>
          <div className="text-[11px] text-ink-secondary mt-0.5">127.0.0.1:8080</div>
        </div>

        <div className="h-px bg-line" />

        {/* Ollama Daemon :11434 */}
        <div>
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] font-semibold tracking-wider text-ink-muted">
              {t.nav.ollamaDaemon}
            </span>
            <span
              className={`flex items-center gap-1 text-[10px] font-semibold ${
                health.ollama ? 'text-accent-ink' : 'text-amber-500'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  health.ollama ? 'bg-accent' : 'bg-amber-500'
                }`}
              />
              {health.ollama ? t.common.active : t.common.offline}
            </span>
          </div>
          <div className="text-[11px] text-ink-secondary mt-0.5">127.0.0.1:11434</div>
        </div>

        <div className="h-px bg-line" />

        {/* C++ Voice Engine :5000 */}
        <div>
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] font-semibold tracking-wider text-ink-muted">
              {t.nav.cppVoice}
            </span>
            <span className="text-[10px] font-semibold text-accent-ink">
              {t.nav.bargeIn}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-ink-secondary mt-0.5">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                health.cppVoice ? 'bg-accent' : 'bg-amber-500'
              }`}
            />
            <span className="truncate">
              {health.cppVoice ? t.nav.ultraLowJitter : t.nav.voiceStandby}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
