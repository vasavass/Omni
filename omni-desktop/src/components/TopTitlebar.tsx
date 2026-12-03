import {
  Minus,
  Moon,
  PanelBottomClose,
  Square,
  Sun,
  Zap,
} from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';
import {
  windowHideToTray,
  windowMinimize,
  windowToggleMaximize,
} from '../services/tauriBridge';
import type { HardwareInfo, Locale, RoutingMode, ThemeMode } from '../types/omni';

interface TopTitlebarProps {
  t: TranslationDict;
  routingMode: RoutingMode;
  onChangeRoutingMode: (mode: RoutingMode) => void;
  hardware: HardwareInfo;
  usedVramGb: number;
  locale: Locale;
  onChangeLocale: (locale: Locale) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isScanning: boolean;
  onScanPc: () => void;
}

function compactGpuName(raw: string): string {
  const cleaned = raw
    .replace(/^AMD\s+Radeon\s+/i, '')
    .replace(/^NVIDIA\s+GeForce\s+/i, '')
    .replace(/^Intel\(R\)\s+/i, '')
    .replace(/\s*\(0x[0-9a-f]+.*$/i, '')
    .trim();
  if (cleaned.length <= 16) return cleaned;
  return `${cleaned.slice(0, 15)}…`;
}

export function TopTitlebar({
  t,
  routingMode,
  onChangeRoutingMode,
  hardware,
  usedVramGb,
  locale,
  onChangeLocale,
  theme,
  onToggleTheme,
  isScanning,
  onScanPc,
}: TopTitlebarProps) {
  const gpuShort = compactGpuName(hardware.gpuName);
  const vramText = `${usedVramGb.toFixed(1)}/${hardware.totalVramGb.toFixed(1)} GB`;
  const tempText = `${hardware.gpuTempC ?? 42}°C`;

  return (
    <header
      data-tauri-drag-region
      className="h-12 shrink-0 border-b border-line bg-sidebar px-3 flex items-center justify-between gap-2"
    >
      {/* Left: Traffic Lights + OMNI v0.7.0-alpha */}
      <div className="flex items-center gap-2.5 shrink-0" data-tauri-drag-region>
        <div className="flex items-center gap-1.5 pr-1">
          <button
            type="button"
            onClick={() => void windowHideToTray()}
            title={t.common.hideToTray}
            aria-label={t.common.hideToTray}
            className="w-3 h-3 rounded-full bg-[#ff5f57] hover:brightness-110 transition-transform active:scale-90 border border-black/15"
          />
          <button
            type="button"
            onClick={() => void windowMinimize()}
            title={t.common.minimize}
            aria-label={t.common.minimize}
            className="w-3 h-3 rounded-full bg-[#febc2e] hover:brightness-110 transition-transform active:scale-90 border border-black/15"
          />
          <button
            type="button"
            onClick={() => void windowToggleMaximize()}
            title={t.common.maximize}
            aria-label={t.common.maximize}
            className="w-3 h-3 rounded-full bg-[#28c840] hover:brightness-110 transition-transform active:scale-90 border border-black/15"
          />
        </div>

        <div className="h-4 w-px bg-line" />

        <div className="flex items-center gap-2" data-tauri-drag-region>
          <span className="text-[13px] font-bold tracking-tight text-ink-primary">
            OMNI
          </span>
          <span className="px-2 py-0.5 rounded-md border border-line bg-muted font-mono text-[11px] font-medium text-ink-secondary">
            {t.common.versionBadge}
          </span>
        </div>
      </div>

      {/* Center: HYBRID_AUTO | STRICT_LOCAL segmented pill */}
      <div className="flex items-center rounded-lg border border-line bg-muted p-0.5 shrink-0">
        <button
          type="button"
          onClick={() => onChangeRoutingMode('HYBRID_AUTO')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold transition-colors ${
            routingMode === 'HYBRID_AUTO'
              ? 'bg-accent text-accent-fg shadow-sm'
              : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              routingMode === 'HYBRID_AUTO' ? 'bg-accent-fg' : 'bg-ink-muted/50'
            }`}
          />
          {t.common.hybridAuto}
        </button>
        <button
          type="button"
          onClick={() => onChangeRoutingMode('STRICT_LOCAL')}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold transition-colors ${
            routingMode === 'STRICT_LOCAL'
              ? 'bg-accent text-accent-fg shadow-sm'
              : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          {routingMode === 'STRICT_LOCAL' && (
            <span className="w-1.5 h-1.5 rounded-full bg-accent-fg" />
          )}
          {t.common.strictLocal}
        </button>
      </div>

      {/* Right: Live GPU pill + EN|RU + One-Click Theme Toggle + Scan PC + Native Controls */}
      <div className="flex items-center gap-2 min-w-0">
        {/* Live GPU Telemetry Badge */}
        <div
          className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-line bg-muted/80 font-mono text-[11px] text-ink-secondary truncate max-w-[270px]"
          title={`${hardware.gpuName} • VRAM ${vramText} • ${tempText}`}
        >
          <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
          <span className="truncate">
            {gpuShort} • VRAM {vramText} • {tempText}
          </span>
        </div>

        {/* UI Language Toggle EN | RU */}
        <div className="flex items-center rounded-lg border border-line bg-muted p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onChangeLocale('en')}
            className={`px-2 py-1 rounded-md font-mono text-[11px] font-semibold transition-colors ${
              locale === 'en'
                ? 'bg-accent text-accent-fg'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onChangeLocale('ru')}
            className={`px-2 py-1 rounded-md font-mono text-[11px] font-semibold transition-colors ${
              locale === 'ru'
                ? 'bg-accent text-accent-fg'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            RU
          </button>
        </div>

        {/* One-Click Theme Toggle (Obsidian Dark <-> Paper Light) */}
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'paper' ? t.common.switchToDark : t.common.switchToLight}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-line bg-card hover:bg-muted text-[11px] font-medium text-ink-primary transition-colors shrink-0"
        >
          {theme === 'paper' ? (
            <>
              <Moon className="w-3.5 h-3.5 text-amber-500" />
              <span className="hidden md:inline">{t.common.obsidianDark}</span>
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden md:inline">{t.common.paperLight}</span>
            </>
          )}
        </button>

        {/* Scan PC Probe Button */}
        <button
          type="button"
          onClick={onScanPc}
          disabled={isScanning}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-accent/40 bg-accent/10 hover:bg-accent/20 font-mono text-[11px] font-semibold text-accent-ink transition-colors shrink-0 disabled:opacity-60"
        >
          <Zap className={`w-3.5 h-3.5 ${isScanning ? 'animate-pulse' : ''}`} />
          <span>{isScanning ? t.common.scanning : t.common.scanPc}</span>
        </button>

        {/* Native Window Controls (Minimize / Maximize / Hide to Tray) */}
        <div className="flex items-center border-l border-line pl-1.5 gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => void windowMinimize()}
            title={t.common.minimize}
            aria-label={t.common.minimize}
            className="p-1.5 rounded-md text-ink-muted hover:text-ink-primary hover:bg-muted transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void windowToggleMaximize()}
            title={t.common.maximize}
            aria-label={t.common.maximize}
            className="p-1.5 rounded-md text-ink-muted hover:text-ink-primary hover:bg-muted transition-colors"
          >
            <Square className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => void windowHideToTray()}
            title={t.common.hideToTray}
            aria-label={t.common.hideToTray}
            className="p-1.5 rounded-md text-ink-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
          >
            <PanelBottomClose className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
