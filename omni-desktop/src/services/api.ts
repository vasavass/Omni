import type {
  ActiveModelsMap,
  CatalogModel,
  CustomModelPayload,
  HardwareInfo,
  RoleKey,
  RoutingMode,
} from '../types/omni';

export const JAVA_BASE_URL = 'http://127.0.0.1:8080';

export const DEFAULT_ACTIVE_MODELS: ActiveModelsMap = {
  CHAT: 'deepseek-ai/deepseek-v4.1-flash',
  CODER: 'qwen2.5-coder:7b',
  REASONING: 'deepseek-r1:8b',
  VISION: 'qwen3-vl:8b',
};

export const FALLBACK_CATALOG_MODELS: CatalogModel[] = [
  {
    modelId: 'deepseek-ai/deepseek-v4.1-flash',
    displayName: 'DeepSeek V4.1 Flash',
    role: 'CHAT',
    tier: 'Cloud Tier 8',
    provider: 'NVIDIA NIM API',
    runtimeType: 'CLOUD',
    diskSizeGb: 0,
    requiredVramGb: 0,
    requiredRamGb: 0,
    expectedSpeed: '185 t/s',
    description: 'Ultra-fast general & tool-calling ReAct orchestrator over NVIDIA NIM.',
    hardwareStatus: 'CLOUD READY',
    installed: true,
  },
  {
    modelId: 'nvidia/llama-3.1-nemotron-ultra-253b-v1',
    displayName: 'NVIDIA Nemotron Ultra 253B',
    role: 'REASONING',
    tier: 'Cloud Tier 8',
    provider: 'NVIDIA NIM API',
    runtimeType: 'CLOUD',
    diskSizeGb: 0,
    requiredVramGb: 0,
    requiredRamGb: 0,
    expectedSpeed: '95 t/s',
    description: 'High-depth reasoning & multi-step enterprise fallback model.',
    hardwareStatus: 'CLOUD READY',
    installed: true,
  },
  {
    modelId: 'llama-3.3-70b-versatile',
    displayName: 'Llama 3.3 70B Versatile',
    role: 'CHAT',
    tier: 'Cloud Tier 8',
    provider: 'Groq Cloud LPU',
    runtimeType: 'CLOUD',
    diskSizeGb: 0,
    requiredVramGb: 0,
    requiredRamGb: 0,
    expectedSpeed: '800 t/s',
    description: 'Hot LPU low-latency failover engine (~28ms TTFT).',
    hardwareStatus: 'CLOUD READY',
    installed: true,
  },
  {
    modelId: 'qwen/qwen3-coder-480b-a35b-instruct',
    displayName: 'Qwen3 Coder 480B (MoE)',
    role: 'CODER',
    tier: 'Cloud Tier 8',
    provider: 'NVIDIA NIM API',
    runtimeType: 'CLOUD',
    diskSizeGb: 0,
    requiredVramGb: 0,
    requiredRamGb: 0,
    expectedSpeed: '140 t/s',
    description: 'Flagship cloud software engineering & patch synthesis engine.',
    hardwareStatus: 'CLOUD READY',
    installed: true,
  },
  {
    modelId: 'deepseek-ai/deepseek-r1-0528',
    displayName: 'DeepSeek R1 (671B Cloud)',
    role: 'REASONING',
    tier: 'Cloud Tier 8',
    provider: 'NVIDIA NIM API',
    runtimeType: 'CLOUD',
    diskSizeGb: 0,
    requiredVramGb: 0,
    requiredRamGb: 0,
    expectedSpeed: '78 t/s',
    description: 'Deep chain-of-thought architecture verification and debugging.',
    hardwareStatus: 'CLOUD READY',
    installed: true,
  },
  {
    modelId: 'meta/llama-3.2-90b-vision-instruct',
    displayName: 'Llama 3.2 90B Vision',
    role: 'VISION',
    tier: 'Cloud Tier 8',
    provider: 'NVIDIA NIM API',
    runtimeType: 'CLOUD',
    diskSizeGb: 0,
    requiredVramGb: 0,
    requiredRamGb: 0,
    expectedSpeed: '88 t/s',
    description: 'High-resolution desktop UI & multimodal document inspection.',
    hardwareStatus: 'CLOUD READY',
    installed: true,
  },
  {
    modelId: 'qwen2.5-coder:7b',
    displayName: 'Qwen 2.5 Coder 7B',
    role: 'CODER',
    tier: 'Local Tier 2',
    provider: 'Ollama Local',
    runtimeType: 'LOCAL',
    diskSizeGb: 4.7,
    requiredVramGb: 5.5,
    requiredRamGb: 8.0,
    expectedSpeed: '62 t/s',
    description: 'Fast deterministic code generation & clipboard automation model.',
    hardwareStatus: 'VRAM FIT',
    installed: true,
  },
  {
    modelId: 'deepseek-r1:8b',
    displayName: 'DeepSeek R1 8B',
    role: 'REASONING',
    tier: 'Local Tier 2',
    provider: 'Ollama Local',
    runtimeType: 'LOCAL',
    diskSizeGb: 4.9,
    requiredVramGb: 5.8,
    requiredRamGb: 8.0,
    expectedSpeed: '58 t/s',
    description: 'Air-gapped local reasoning distilled model for 8GB VRAM GPUs.',
    hardwareStatus: 'VRAM FIT',
    installed: true,
  },
  {
    modelId: 'qwen3-vl:8b',
    displayName: 'Qwen3 VL 8B',
    role: 'VISION',
    tier: 'Local Tier 3',
    provider: 'Ollama Local',
    runtimeType: 'LOCAL',
    diskSizeGb: 5.4,
    requiredVramGb: 6.8,
    requiredRamGb: 10.0,
    expectedSpeed: '44 t/s',
    description: 'Local screen-parsing and visual grounding model via Ollama.',
    hardwareStatus: 'VRAM FIT',
    installed: true,
  },
  {
    modelId: 'qwen3:4b',
    displayName: 'Qwen3 4B Fast',
    role: 'CHAT',
    tier: 'Local Tier 1',
    provider: 'Ollama Local',
    runtimeType: 'LOCAL',
    diskSizeGb: 2.6,
    requiredVramGb: 3.2,
    requiredRamGb: 6.0,
    expectedSpeed: '95 t/s',
    description: 'Ultra-light local conversational fallback for instant voice response.',
    hardwareStatus: 'OPTIMAL',
    installed: true,
  },
  {
    modelId: 'qwen2.5-coder:14b',
    displayName: 'Qwen 2.5 Coder 14B',
    role: 'CODER',
    tier: 'Local Tier 3',
    provider: 'Ollama Local',
    runtimeType: 'LOCAL',
    diskSizeGb: 9.0,
    requiredVramGb: 10.5,
    requiredRamGb: 16.0,
    expectedSpeed: '21 t/s',
    description: 'Heavy local coding engine using system RAM spillover on 8GB cards.',
    hardwareStatus: 'SPILLOVER',
    installed: false,
  },
  {
    modelId: 'llama3.2-vision:11b',
    displayName: 'Llama 3.2 Vision 11B',
    role: 'VISION',
    tier: 'Local Tier 3',
    provider: 'Ollama Local',
    runtimeType: 'LOCAL',
    diskSizeGb: 7.9,
    requiredVramGb: 8.8,
    requiredRamGb: 14.0,
    expectedSpeed: '26 t/s',
    description: 'Multimodal local vision model for screenshot analysis.',
    hardwareStatus: 'SPILLOVER',
    installed: false,
  },
];

async function fetchJson<T>(path: string, init?: RequestInit, timeoutMs = 2500): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${JAVA_BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} on ${path}`);
    }
    const text = await response.text();
    if (!text) {
      return {} as T;
    }
    return JSON.parse(text) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function getHardware(): Promise<HardwareInfo> {
  const data = await fetchJson<{
    gpuName?: string;
    totalVramGb?: number;
    totalRamGb?: number;
    freeRamGb?: number;
    cpuName?: string;
    cpuThreads?: number;
  }>('/api/models/hardware');
  return {
    gpuName: data.gpuName || 'Detected GPU',
    totalVramGb: Number(data.totalVramGb ?? 8.0),
    totalRamGb: Number(data.totalRamGb ?? 16.0),
    freeRamGb: Number(data.freeRamGb ?? 8.0),
    cpuName: data.cpuName || 'Host CPU',
    cpuThreads: Number(data.cpuThreads ?? 8),
    source: 'backend',
  };
}

export async function getCatalog(): Promise<CatalogModel[]> {
  return fetchJson<CatalogModel[]>('/api/models/catalog');
}

export async function getActiveModels(): Promise<ActiveModelsMap> {
  const data = await fetchJson<Partial<ActiveModelsMap>>('/api/models/active');
  return {
    CHAT: data.CHAT || DEFAULT_ACTIVE_MODELS.CHAT,
    CODER: data.CODER || DEFAULT_ACTIVE_MODELS.CODER,
    REASONING: data.REASONING || DEFAULT_ACTIVE_MODELS.REASONING,
    VISION: data.VISION || DEFAULT_ACTIVE_MODELS.VISION,
  };
}

export async function getRoutingMode(): Promise<RoutingMode> {
  const data = await fetchJson<{ routingMode?: RoutingMode }>('/api/models/routing-mode');
  return data.routingMode === 'STRICT_LOCAL' ? 'STRICT_LOCAL' : 'HYBRID_AUTO';
}

export async function selectModelForRole(role: RoleKey, modelId: string): Promise<void> {
  await fetchJson('/api/models/select', {
    method: 'POST',
    body: JSON.stringify({ role, modelId }),
  });
}

export async function selectModelForAllRoles(modelId: string): Promise<void> {
  await fetchJson('/api/models/select-all', {
    method: 'POST',
    body: JSON.stringify({ modelId }),
  });
}

export async function setRoutingModeApi(mode: RoutingMode): Promise<void> {
  await fetchJson('/api/models/routing-mode', {
    method: 'POST',
    body: JSON.stringify({ mode }),
  });
}

export async function saveProviderKeyApi(provider: string, apiKey: string): Promise<void> {
  await fetchJson('/api/models/providers/key', {
    method: 'POST',
    body: JSON.stringify({ provider, apiKey }),
  });
}

export async function registerCustomModelApi(payload: CustomModelPayload): Promise<boolean> {
  try {
    await fetchJson('/api/models/custom', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return true;
  } catch {
    // Gracefully ignored if Spring Boot endpoint is not yet implemented or offline
    return false;
  }
}

export async function sendJarvisCommand(text: string): Promise<unknown> {
  return fetchJson(
    '/api/jarvis/command',
    {
      method: 'POST',
      body: JSON.stringify({ text }),
    },
    15000
  );
}

export const DEFAULT_WHITELISTED_APPS: Record<string, string> = {
  notepad: 'notepad.exe',
  calculator: 'calc.exe',
  explorer: 'explorer.exe',
  paint: 'mspaint.exe',
  cmd: 'cmd.exe',
  taskmgr: 'taskmgr.exe',
  brave: 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',
};

export async function getWhitelistedAppsApi(): Promise<Record<string, string>> {
  return fetchJson<Record<string, string>>('/api/jarvis/apps');
}

export async function saveWhitelistedAppApi(
  alias: string,
  path: string
): Promise<Record<string, string>> {
  const res = await fetchJson<{ status: string; apps: Record<string, string> }>(
    '/api/jarvis/apps',
    {
      method: 'POST',
      body: JSON.stringify({ alias, path }),
    }
  );
  return res.apps;
}

export async function deleteWhitelistedAppApi(alias: string): Promise<Record<string, string>> {
  const res = await fetchJson<{ status: string; apps: Record<string, string> }>(
    `/api/jarvis/apps/${encodeURIComponent(alias)}`,
    {
      method: 'DELETE',
    }
  );
  return res.apps;
}

export async function testLaunchWhitelistedAppApi(alias: string): Promise<void> {
  await fetchJson(`/api/jarvis/apps/${encodeURIComponent(alias)}/launch`, {
    method: 'POST',
  });
}

export async function pullModelApi(
  modelId: string,
  displayName?: string
): Promise<{ status: string; modelId: string }> {
  return fetchJson<{ status: string; modelId: string }>(
    '/api/models/pull',
    {
      method: 'POST',
      body: JSON.stringify({ modelId, displayName: displayName || '' }),
    },
    8000
  );
}

export async function getActiveDownloadsApi(): Promise<string[]> {
  return fetchJson<string[]>('/api/models/pull/active');
}

/**
 * Live SSE stream for Jarvis execution telemetry & model download progress.
 * Listens to both default and named Spring Boot SseEmitter events.
 */
export function connectJarvisEvents(
  onMessage: (payload: Record<string, unknown>, eventType?: string) => void
): () => void {
  let source: EventSource | null = null;
  let closed = false;

  const dispatch = (eventType: string, rawData: string) => {
    if (closed || !rawData) return;
    try {
      const parsed = JSON.parse(rawData) as Record<string, unknown>;
      onMessage({ ...parsed, _eventType: eventType }, eventType);
    } catch {
      onMessage({ message: rawData, _eventType: eventType }, eventType);
    }
  };

  try {
    source = new EventSource(`${JAVA_BASE_URL}/api/jarvis/events`);
    source.onmessage = (event) => dispatch('MESSAGE', event.data);

    const namedEvents = [
      'WAKE',
      'USER_PROMPT',
      'REACT_STEP',
      'FINAL_ANSWER',
      'MODEL_PULL_PROGRESS',
    ];
    for (const evtName of namedEvents) {
      source.addEventListener(evtName, (event) => {
        const msgEvent = event as MessageEvent<string>;
        dispatch(evtName, msgEvent.data);
      });
    }

    source.onerror = () => {
      if (source) {
        source.close();
        source = null;
      }
    };
  } catch {
    // Ignore SSE creation failures
  }

  return () => {
    closed = true;
    if (source) {
      source.close();
      source = null;
    }
  };
}
