export type ViewId = 'workspace' | 'capabilities' | 'arsenal' | 'cloud' | 'telemetry';

export type RoleKey = 'CHAT' | 'CODER' | 'REASONING' | 'VISION';

export type RoutingMode = 'HYBRID_AUTO' | 'STRICT_LOCAL';

export type ThemeMode = 'obsidian' | 'paper';

export type AccentColor = 'mint' | 'orange' | 'cobalt' | 'mono';

export type Locale = 'en' | 'ru';

export type VoiceLang = 'EN' | 'RU' | 'LT';

export type RuntimeType = 'CLOUD' | 'LOCAL';

export interface HardwareInfo {
  gpuName: string;
  gpuRendererRaw?: string;
  totalVramGb: number;
  usedVramGb?: number;
  gpuTempC?: number;
  totalRamGb: number;
  freeRamGb: number;
  cpuName: string;
  cpuThreads: number;
  probeLatencyMs?: number;
  source: 'backend' | 'webgl_fallback';
}

export interface CatalogModel {
  modelId: string;
  displayName: string;
  role: RoleKey;
  tier: string;
  provider?: string;
  runtimeType?: RuntimeType;
  baseUrl?: string;
  diskSizeGb: number;
  requiredVramGb: number;
  requiredRamGb: number;
  expectedSpeed: string;
  description: string;
  hardwareStatus: string;
  installed: boolean;
  isCustom?: boolean;
}

export interface CustomModelPayload {
  modelId: string;
  displayName: string;
  provider: string;
  runtimeType: RuntimeType;
  baseUrl: string;
  apiKey?: string;
  roles: RoleKey[];
}

export type ActiveModelsMap = Record<RoleKey, string>;

export interface ServiceHealth {
  springBoot: boolean;
  cppVoice: boolean;
  ollama: boolean;
  lastCheckedAt: number;
}

export interface ExecutionStepTrace {
  id: string;
  kind: 'user' | 'step' | 'system';
  timestamp: string;
  operatorText?: string;
  stepNumber?: string;
  title?: string;
  latencyMs?: number;
  status?: 'ok' | 'running' | 'error';
  reason?: string;
  toolCall?: string;
  toolResult?: string;
}

export interface AppSettings {
  theme: ThemeMode;
  accent: AccentColor;
  locale: Locale;
  voiceLang: VoiceLang;
  closeToTray: boolean;
  socketTimeoutMs: number;
}

export interface ModelPullProgressEvent {
  modelId: string;
  status: string;
  percent: number;
  completed: number;
  total: number;
  done: boolean;
  error?: string;
  timestamp?: number;
}
