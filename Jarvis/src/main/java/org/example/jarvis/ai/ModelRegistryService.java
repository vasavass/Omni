package org.example.jarvis.ai;

import jakarta.annotation.PostConstruct;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.dto.HardwareStatus;
import org.example.jarvis.ai.dto.ModelProfileMetadata;
import org.example.jarvis.ai.dto.ModelRole;
import org.example.jarvis.ai.dto.ModelTier;
import org.example.jarvis.config.AppConfig;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import org.example.jarvis.ai.dto.CustomModelRequest;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
@RequiredArgsConstructor
public class ModelRegistryService {

    private final AppConfig appConfig;
    private final HardwareInspectorService hardwareInspectorService;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    private static final String SETTINGS_FILE_NAME = "user-settings.json";

    private final Map<String, ModelProfileMetadata> rawCatalog = new LinkedHashMap<>();
    private final Map<ModelRole, String> activeModels = new ConcurrentHashMap<>();
    private final Map<String, String> runtimeApiKeys = new ConcurrentHashMap<>();
    private final Map<String, String> customModelProviders = new ConcurrentHashMap<>();
    private final Map<String, CustomModelRequest> customModelsStore = new LinkedHashMap<>();
    private final Map<String, String> userWhitelistedApps = new LinkedHashMap<>();
    private final Set<String> removedDefaultApps = ConcurrentHashMap.newKeySet();
    private volatile String currentRoutingMode = "HYBRID_AUTO";

    @Data
    public static class UserSettingsData {
        private String routingMode = "HYBRID_AUTO";
        private Map<String, String> activeModels = new LinkedHashMap<>();
        private Map<String, String> providerApiKeys = new LinkedHashMap<>();
        private List<CustomModelRequest> customModels = new ArrayList<>();
        private Map<String, String> whitelistedApps = new LinkedHashMap<>();
        private List<String> removedApps = new ArrayList<>();
    }

    @PostConstruct
    public void init() {
        initBaseCatalog();
        loadUserSettings();
        refreshInstalledStatus();
        log.info("[ModelRegistry] Initialized catalog with {} models. Routing mode='{}'",
                rawCatalog.size(), currentRoutingMode);
    }

    private void initBaseCatalog() {
        // --- Tier 1: Ultra-Light ---
        addModel("qwen3.5:0.8b", "Qwen 3.5 0.8B", ModelRole.CHAT, ModelTier.TIER_1_ULTRA_LIGHT,
                1.3, 1.8, 0.5, "80-120 t/s", "Ultra-fast voice/chat assistant for low specs");
        addModel("qwen3.5:2b", "Qwen 3.5 2B", ModelRole.CHAT, ModelTier.TIER_1_ULTRA_LIGHT,
                2.7, 2.4, 0.8, "70-90 t/s", "Compact dense model for edge logic");
        addModel("deepseek-r1:1.5b", "DeepSeek R1 Distill 1.5B", ModelRole.REASONING, ModelTier.TIER_1_ULTRA_LIGHT,
                1.1, 1.8, 0.5, "80-100 t/s", "Lightweight Chain-of-Thought reasoning");

        // --- Tier 2: Light ---
        addModel("qwen3:4b-instruct", "Qwen 3 4B Instruct", ModelRole.CHAT, ModelTier.TIER_2_LIGHT,
                2.5, 3.2, 1.0, "54.0 t/s", "Fast daily assistant with 256K context");
        addModel("qwen3.5:4b", "Qwen 3.5 4B", ModelRole.CHAT, ModelTier.TIER_2_LIGHT,
                3.3, 3.8, 1.0, "45-55 t/s", "Balanced modern assistant with reasoning");
        addModel("phi3.5:3.8b", "Phi 3.5 Mini 3.8B", ModelRole.CHAT, ModelTier.TIER_2_LIGHT,
                2.2, 3.4, 1.0, "45-50 t/s", "High quality compact chat model from Microsoft");

        // --- Tier 3: Medium (Gold Standard for 8GB VRAM) ---
        addModel("qwen3:8b", "Qwen 3 8B Thinking", ModelRole.CHAT, ModelTier.TIER_3_MEDIUM,
                5.2, 5.8, 1.5, "28-35 t/s", "Flagship dense model with native thinking mode");
        addModel("qwen3.5:9b", "Qwen 3.5 9B", ModelRole.CHAT, ModelTier.TIER_3_MEDIUM,
                6.6, 6.5, 1.5, "25-32 t/s", "Next-gen MoE/Delta hybrid architecture");
        addModel("deepseek-r1:8b", "DeepSeek R1 Distill 8B", ModelRole.REASONING, ModelTier.TIER_3_MEDIUM,
                5.2, 5.8, 1.5, "25-30 t/s", "Powerful step-by-step reasoning (CoT)");
        addModel("qwen3-vl:8b", "Qwen 3 VL 8B Vision", ModelRole.VISION, ModelTier.TIER_3_MEDIUM,
                6.1, 6.8, 1.5, "20-25 t/s", "Multimodal vision & GUI screen inspector");
        addModel("qwen2.5-coder:7b", "Qwen 2.5 Coder 7B", ModelRole.CODER, ModelTier.TIER_3_MEDIUM,
                4.7, 5.5, 1.5, "30-38 t/s", "Dedicated software engineering model");

        // --- Tier 4: Recommended Medium ---
        addModel("qwen3:14b", "Qwen 3 14B", ModelRole.CHAT, ModelTier.TIER_4_REC_MEDIUM,
                9.0, 7.5, 4.0, "12-16 t/s", "Deep intelligence hybrid offload model");
        addModel("deepseek-r1:14b", "DeepSeek R1 Distill 14B", ModelRole.REASONING, ModelTier.TIER_4_REC_MEDIUM,
                9.0, 7.5, 4.0, "10-14 t/s", "Advanced math and architectural reasoning");
        addModel("mistral-nemo:12b", "Mistral NeMo 12B", ModelRole.CHAT, ModelTier.TIER_4_REC_MEDIUM,
                7.1, 7.0, 2.5, "15-20 t/s", "128K context European open model");

        // --- Tier 5: Medium High ---
        addModel("codestral:22b-v0.1-q3_K_M", "Codestral 22B Q3_K_M", ModelRole.CODER, ModelTier.TIER_5_MEDIUM_HIGH,
                9.8, 7.5, 5.5, "4-7 t/s", "Heavy enterprise code generation (experimental)");
        addModel("mistral-small:24b", "Mistral Small 24B", ModelRole.CHAT, ModelTier.TIER_5_MEDIUM_HIGH,
                14.2, 8.0, 9.0, "3-5 t/s", "High reasoning capacity European model");
        addModel("qwen3.5:27b", "Qwen 3.5 27B", ModelRole.CHAT, ModelTier.TIER_5_MEDIUM_HIGH,
                16.8, 8.0, 9.5, "3-5 t/s", "Comprehensive analytical powerhouse");

        // --- Tier 6: High ---
        addModel("qwen3:30b-a3b", "Qwen 3 30B MoE (Active 3B)", ModelRole.CHAT, ModelTier.TIER_6_HIGH,
                19.0, 8.0, 20.0, "30-45 t/s (32GB RAM)", "Sparse MoE: 30B knowledge at 3B speed");
        addModel("deepseek-r1:32b", "DeepSeek R1 Distill 32B", ModelRole.REASONING, ModelTier.TIER_6_HIGH,
                20.0, 8.0, 22.0, "1-2 t/s (Requires 32GB+)", "Near frontier reasoning performance");

        // --- Tier 7: Max Effort ---
        addModel("llama3.3:70b", "Llama 3.3 70B Versatile", ModelRole.CHAT, ModelTier.TIER_7_MAX_EFFORT,
                43.0, 24.0, 48.0, "20-30 t/s (Workstation)", "State-of-the-art open weights flagship");

        // --- Tier 8: Cloud Free Supercluster ---
        addCloudModel("nvidia/nemotron-3-ultra-550b-a55b", "NVIDIA DGX Nemotron 3 Ultra (550B MoE)",
                ModelRole.CHAT, ModelTier.TIER_8_CLOUD_FREE, "NVIDIA DGX Cloud hosted 550B MoE (~0.8s latency)");
        addCloudModel("nvidia/nemotron-3.5-super-vl-120b-a12b", "NVIDIA Nemotron 3.5 Super-VL (120B)",
                ModelRole.VISION, ModelTier.TIER_8_CLOUD_FREE, "Ultra multimodal vision & chat cloud inspector (~0.9s latency)");
        addCloudModel("deepseek-ai/deepseek-v4.1-flash", "NVIDIA DGX DeepSeek V4.1 Flash (552B MoE)",
                ModelRole.REASONING, ModelTier.TIER_8_CLOUD_FREE, "NVIDIA DGX Cloud hosted 552B MoE deep thinker");
        addCloudModel("minimaxai/minimax-m3.1-flash", "NVIDIA MiniMax M3.1 Flash",
                ModelRole.CODER, ModelTier.TIER_8_CLOUD_FREE, "Fast cloud coding & agentic model via NVIDIA NIM");
        addCloudModel("llama-3.3-70b-versatile", "Groq LPU Llama 3.3 70B (800 t/s)",
                ModelRole.CHAT, ModelTier.TIER_8_CLOUD_FREE, "Ultra low-latency voice chip inference via Groq");
        addCloudModel("gemini-2.5-flash", "Google Gemini 2.5 Flash (1M Context)",
                ModelRole.CHAT, ModelTier.TIER_8_CLOUD_FREE, "High reliability Google cloud brain with 1M tokens");
    }

    private void addModel(String id, String name, ModelRole role, ModelTier tier,
                          double disk, double vram, double ram, String speed, String desc) {
        HardwareStatus status = hardwareInspectorService.evaluateCompatibility(vram, ram);
        rawCatalog.put(id, new ModelProfileMetadata(id, name, role, tier, disk, vram, ram, speed, desc, status, false));
    }

    private void addCloudModel(String id, String name, ModelRole role, ModelTier tier, String desc) {
        rawCatalog.put(id, new ModelProfileMetadata(id, name, role, tier, 0.0, 0.0, 0.0, "Cloud Latency ~0.8s", desc,
                HardwareStatus.GREEN_OPTIMAL, false));
    }

    public synchronized void refreshInstalledStatus() {
        Set<String> localInstalled = fetchLocalOllamaModels();
        Set<String> localInstalledLower = new HashSet<>();
        for (String name : localInstalled) {
            localInstalledLower.add(name.toLowerCase(Locale.ROOT));
        }

        for (Map.Entry<String, ModelProfileMetadata> entry : rawCatalog.entrySet()) {
            String modelId = entry.getKey();
            ModelProfileMetadata meta = entry.getValue();

            boolean isInstalled;
            if (meta.tier() == ModelTier.TIER_8_CLOUD_FREE || meta.tier() == ModelTier.TIER_9_CLOUD_PAID) {
                isInstalled = isCloudProviderConfigured(modelId);
            } else {
                String idLower = modelId.toLowerCase(Locale.ROOT);
                isInstalled = localInstalled.contains(modelId)
                        || localInstalled.contains(modelId + ":latest")
                        || localInstalledLower.contains(idLower)
                        || localInstalledLower.contains(idLower + ":latest");
            }

            HardwareStatus liveStatus = hardwareInspectorService.evaluateCompatibility(meta.requiredVramGb(), meta.requiredRamGb());
            rawCatalog.put(modelId, meta.withRuntimeState(liveStatus, isInstalled));
        }
    }

    private Set<String> fetchLocalOllamaModels() {
        Set<String> installed = new HashSet<>();
        try {
            String response = restTemplate.getForObject("http://localhost:11434/api/tags", String.class);
            if (response != null) {
                JsonNode root = objectMapper.readTree(response);
                JsonNode modelsNode = root.path("models");
                if (modelsNode.isArray()) {
                    for (JsonNode m : modelsNode) {
                        String name = m.path("name").asText("");
                        if (!name.isBlank()) {
                            installed.add(name);
                        }
                    }
                }
            }
        } catch (Exception e) {
            log.debug("[ModelRegistry] Local Ollama not reachable on :11434: {}", e.getMessage());
        }
        return installed;
    }

    public boolean isCloudProviderConfigured(String modelId) {
        String provider = resolveCloudProviderForModel(modelId);
        return provider != null && isApiKeyPresent(provider);
    }

    public String resolveCloudProviderForModel(String modelId) {
        if (modelId == null) {
            return null;
        }
        String customProvider = customModelProviders.get(modelId);
        if (customProvider != null && !customProvider.isBlank()) {
            return customProvider;
        }
        if (modelId.startsWith("deepseek-ai/") || modelId.startsWith("nvidia/") ||
                modelId.startsWith("minimaxai/") || modelId.startsWith("qwen/") || modelId.startsWith("meta/")) {
            return "nvidia";
        }
        if (modelId.contains("llama-3.3-70b-versatile")) {
            return "groq";
        }
        if (modelId.startsWith("gemini-")) {
            return "gemini";
        }
        if (modelId.startsWith("openrouter/")) {
            return "openrouter";
        }
        return null;
    }

    private boolean isApiKeyPresent(String providerName) {
        String key = getEffectiveApiKey(providerName);
        return key != null && !key.isBlank();
    }

    public String getEffectiveApiKey(String providerName) {
        if (providerName == null) {
            return null;
        }
        String key = runtimeApiKeys.get(providerName.toLowerCase(Locale.ROOT));
        if (key != null && !key.isBlank()) {
            return key;
        }
        AppConfig.CloudProviderConfig cfg = appConfig.getProviders().get(providerName);
        if (cfg != null && cfg.getApiKey() != null && !cfg.getApiKey().isBlank()) {
            return cfg.getApiKey();
        }
        if (providerName.toLowerCase(Locale.ROOT).startsWith("nvidia-")) {
            String mainNvidiaKey = runtimeApiKeys.get("nvidia");
            if (mainNvidiaKey != null && !mainNvidiaKey.isBlank()) {
                return mainNvidiaKey;
            }
            AppConfig.CloudProviderConfig mainNvidiaCfg = appConfig.getProviders().get("nvidia");
            if (mainNvidiaCfg != null && mainNvidiaCfg.getApiKey() != null && !mainNvidiaCfg.getApiKey().isBlank()) {
                return mainNvidiaCfg.getApiKey();
            }
        }
        return null;
    }

    public boolean isCloudModelId(String modelId) {
        if (modelId == null) {
            return false;
        }
        String lower = modelId.toLowerCase(Locale.ROOT);
        if (lower.startsWith("hf.co/") || lower.startsWith("huggingface.co/")) {
            return false;
        }
        if (customModelProviders.containsKey(modelId)) {
            return true;
        }
        ModelProfileMetadata meta = rawCatalog.get(modelId);
        if (meta != null) {
            return meta.tier() == ModelTier.TIER_8_CLOUD_FREE || meta.tier() == ModelTier.TIER_9_CLOUD_PAID;
        }
        return modelId.contains("/") || modelId.startsWith("gemini-") || modelId.equals("llama-3.3-70b-versatile");
    }

    public synchronized Collection<ModelProfileMetadata> getCatalog() {
        refreshInstalledStatus();
        return new ArrayList<>(rawCatalog.values());
    }

    public String getActiveModelForRole(ModelRole role) {
        String selected = activeModels.get(role);
        if (selected != null && !selected.isBlank()) {
            return selected;
        }
        String fallback = appConfig.getModels().get(role.name().toLowerCase(Locale.ROOT));
        if (fallback != null && !fallback.isBlank()) {
            return fallback;
        }
        return switch (role) {
            case CHAT -> "qwen3:4b-instruct";
            case CODER -> "qwen2.5-coder:7b";
            case REASONING -> "deepseek-r1:8b";
            case VISION -> "qwen3-vl:8b";
        };
    }

    public synchronized void selectModel(ModelRole role, String modelId) {
        if (modelId != null && !modelId.isBlank()) {
            activeModels.put(role, modelId);
            if (!isCloudModelId(modelId) && appConfig.getModels() != null) {
                appConfig.getModels().put(role.name().toLowerCase(Locale.ROOT), modelId);
            } else if (isCloudModelId(modelId)) {
                String provider = resolveCloudProviderForModel(modelId);
                if (provider != null && appConfig.getProviders().get(provider) != null) {
                    appConfig.getProviders().get(provider).setDefaultModel(modelId);
                }
            }
            saveUserSettings();
            log.info("[ModelRegistry] Selected model '{}' for role '{}'", modelId, role);
        }
    }

    public synchronized void selectModelForAllRoles(String modelId) {
        if (modelId == null || modelId.isBlank()) {
            return;
        }
        for (ModelRole role : ModelRole.values()) {
            activeModels.put(role, modelId);
            if (!isCloudModelId(modelId) && appConfig.getModels() != null) {
                appConfig.getModels().put(role.name().toLowerCase(Locale.ROOT), modelId);
            }
        }
        if (isCloudModelId(modelId)) {
            this.currentRoutingMode = "HYBRID_AUTO";
            this.appConfig.setRoutingMode("HYBRID_AUTO");
            String provider = resolveCloudProviderForModel(modelId);
            if (provider != null && appConfig.getProviders().get(provider) != null) {
                appConfig.getProviders().get(provider).setDefaultModel(modelId);
            }
        }
        saveUserSettings();
        log.info("[ModelRegistry] Global Override: Model '{}' applied to ALL roles!", modelId);
    }

    public synchronized void setRoutingMode(String mode) {
        if ("STRICT_LOCAL".equalsIgnoreCase(mode) || "HYBRID_AUTO".equalsIgnoreCase(mode)) {
            this.currentRoutingMode = mode.toUpperCase(Locale.ROOT);
            this.appConfig.setRoutingMode(this.currentRoutingMode);
            saveUserSettings();
            log.info("[ModelRegistry] Routing mode updated to '{}'", this.currentRoutingMode);
        }
    }

    public String getRoutingMode() {
        return currentRoutingMode;
    }

    public synchronized void updateProviderApiKey(String providerName, String apiKey) {
        if (providerName != null && apiKey != null) {
            String normalized = providerName.toLowerCase(Locale.ROOT);
            runtimeApiKeys.put(normalized, apiKey.trim());
            AppConfig.CloudProviderConfig cfg = appConfig.getProviders().get(normalized);
            if (cfg != null) {
                cfg.setApiKey(apiKey.trim());
            }
            saveUserSettings();
            refreshInstalledStatus();
            log.info("[ModelRegistry] Updated API key for provider '{}'", providerName);
        }
    }

    public Map<ModelRole, String> getActiveModels() {
        Map<ModelRole, String> result = new LinkedHashMap<>();
        for (ModelRole role : ModelRole.values()) {
            result.put(role, getActiveModelForRole(role));
        }
        return result;
    }

    private Path resolveSettingsPath() {
        String appData = System.getenv("APPDATA");
        if (appData != null && !appData.isBlank()) {
            return Paths.get(appData, "OMNI", SETTINGS_FILE_NAME);
        }
        String userHome = System.getProperty("user.home");
        if (userHome != null && !userHome.isBlank()) {
            return Paths.get(userHome, ".omni", SETTINGS_FILE_NAME);
        }
        return Paths.get(".omni", SETTINGS_FILE_NAME);
    }

    private void loadUserSettings() {
        Path settingsPath = resolveSettingsPath();
        File file = settingsPath.toFile();
        boolean migratedFromLegacy = false;

        if (!file.exists()) {
            File legacyFile = new File(SETTINGS_FILE_NAME);
            if (legacyFile.exists()) {
                log.info("[ModelRegistry] Migrating legacy settings from '{}' to '{}'",
                        legacyFile.getAbsolutePath(), settingsPath.toAbsolutePath());
                file = legacyFile;
                migratedFromLegacy = true;
            } else {
                this.currentRoutingMode = appConfig.getRoutingMode() != null ? appConfig.getRoutingMode() : "HYBRID_AUTO";
                activeModels.put(ModelRole.CHAT, appConfig.getModels().getOrDefault("chat", "nvidia/nemotron-3-ultra-550b-a55b"));
                activeModels.put(ModelRole.CODER, appConfig.getModels().getOrDefault("coder", "qwen2.5-coder:7b"));
                activeModels.put(ModelRole.REASONING, appConfig.getModels().getOrDefault("reasoning", "deepseek-r1:8b"));
                activeModels.put(ModelRole.VISION, appConfig.getModels().getOrDefault("vision", "qwen3-vl:8b"));
                return;
            }
        }

        try {
            UserSettingsData data = objectMapper.readValue(file, UserSettingsData.class);
            if (data.getRoutingMode() != null) {
                this.currentRoutingMode = data.getRoutingMode();
                this.appConfig.setRoutingMode(data.getRoutingMode());
            }
            if (data.getCustomModels() != null) {
                for (CustomModelRequest customModel : data.getCustomModels()) {
                    applyCustomModel(customModel, false);
                }
            }
            if (data.getActiveModels() != null) {
                for (Map.Entry<String, String> e : data.getActiveModels().entrySet()) {
                    try {
                        ModelRole role = ModelRole.valueOf(e.getKey().toUpperCase(Locale.ROOT));
                        activeModels.put(role, e.getValue());
                        if (!isCloudModelId(e.getValue()) && appConfig.getModels() != null) {
                            appConfig.getModels().put(role.name().toLowerCase(Locale.ROOT), e.getValue());
                        }
                    } catch (IllegalArgumentException ignored) {}
                }
            }
            if (data.getProviderApiKeys() != null) {
                runtimeApiKeys.putAll(data.getProviderApiKeys());
                for (Map.Entry<String, String> entry : data.getProviderApiKeys().entrySet()) {
                    AppConfig.CloudProviderConfig cfg = appConfig.getProviders().get(entry.getKey().toLowerCase(Locale.ROOT));
                    if (cfg != null) {
                        cfg.setApiKey(entry.getValue());
                    }
                }
            }
            if (data.getRemovedApps() != null && appConfig.getApps() != null) {
                for (String removed : data.getRemovedApps()) {
                    if (removed != null && !removed.isBlank()) {
                        String norm = removed.trim().toLowerCase(Locale.ROOT);
                        removedDefaultApps.add(norm);
                        appConfig.getApps().remove(norm);
                    }
                }
            }
            if (data.getWhitelistedApps() != null && appConfig.getApps() != null) {
                for (Map.Entry<String, String> appEntry : data.getWhitelistedApps().entrySet()) {
                    if (appEntry.getKey() != null && !appEntry.getKey().isBlank()
                            && appEntry.getValue() != null && !appEntry.getValue().isBlank()) {
                        String normAlias = appEntry.getKey().trim().toLowerCase(Locale.ROOT);
                        String normPath = stripWrappingQuotes(appEntry.getValue());
                        userWhitelistedApps.put(normAlias, normPath);
                        appConfig.getApps().put(normAlias, normPath);
                    }
                }
            }
            if (migratedFromLegacy) {
                saveUserSettings();
            }
        } catch (Exception e) {
            log.warn("[ModelRegistry] Failed to parse user-settings.json, using defaults: {}", e.getMessage());
        }
    }

    private void saveUserSettings() {
        try {
            UserSettingsData data = new UserSettingsData();
            data.setRoutingMode(currentRoutingMode);

            Map<String, String> modelsMap = new LinkedHashMap<>();
            for (Map.Entry<ModelRole, String> e : activeModels.entrySet()) {
                modelsMap.put(e.getKey().name(), e.getValue());
            }
            data.setActiveModels(modelsMap);
            data.setProviderApiKeys(new LinkedHashMap<>(runtimeApiKeys));
            data.setCustomModels(new ArrayList<>(customModelsStore.values()));
            data.setWhitelistedApps(new LinkedHashMap<>(userWhitelistedApps));
            data.setRemovedApps(new ArrayList<>(removedDefaultApps));

            Path settingsPath = resolveSettingsPath();
            if (settingsPath.getParent() != null) {
                Files.createDirectories(settingsPath.getParent());
            }
            objectMapper.writerWithDefaultPrettyPrinter().writeValue(settingsPath.toFile(), data);
        } catch (Exception e) {
            log.error("[ModelRegistry] Failed to write user-settings.json", e);
        }
    }
    private static String stripWrappingQuotes(String raw) {
        if (raw == null) {
            return "";
        }
        String s = raw.trim();
        while (s.length() >= 2 && ((s.startsWith("\"") && s.endsWith("\"")) || (s.startsWith("'") && s.endsWith("'")))) {
            s = s.substring(1, s.length() - 1).trim();
        }
        return s;
    }

    public synchronized Map<String, String> getWhitelistedApps() {
        if (appConfig.getApps() == null) {
            return Map.of();
        }
        return new LinkedHashMap<>(appConfig.getApps());
    }

    public synchronized Map<String, String> upsertWhitelistedApp(String alias, String executablePath) {
        if (alias == null || alias.isBlank()) {
            throw new IllegalArgumentException("Alias must not be blank");
        }
        if (executablePath == null || executablePath.isBlank()) {
            throw new IllegalArgumentException("Executable path must not be blank");
        }
        String normAlias = alias.trim().toLowerCase(Locale.ROOT);
        String normPath = stripWrappingQuotes(executablePath);
        if (normPath.isBlank()) {
            throw new IllegalArgumentException("Executable path must not be blank");
        }

        removedDefaultApps.remove(normAlias);
        userWhitelistedApps.put(normAlias, normPath);
        if (appConfig.getApps() != null) {
            appConfig.getApps().put(normAlias, normPath);
        }
        saveUserSettings();
        log.info("[Whitelist] Registered app '{}' -> '{}'", normAlias, normPath);
        return getWhitelistedApps();
    }

    public synchronized Map<String, String> removeWhitelistedApp(String alias) {
        if (alias == null || alias.isBlank()) {
            return getWhitelistedApps();
        }
        String normAlias = alias.trim().toLowerCase(Locale.ROOT);
        userWhitelistedApps.remove(normAlias);
        removedDefaultApps.add(normAlias);
        if (appConfig.getApps() != null) {
            appConfig.getApps().remove(normAlias);
        }
        saveUserSettings();
        log.info("[Whitelist] Removed app '{}'", normAlias);
        return getWhitelistedApps();
    }

    public List<String> getInstalledLocalFallbackModels() {
        Set<String> installed = fetchLocalOllamaModels();
        if (installed.isEmpty()) {
            return List.of();
        }
        List<String> preferredOrder = List.of(
                "qwen3:4b-instruct",
                "qwen3:4b",
                "qwen3.5:4b",
                "phi3.5:3.8b",
                "qwen3.5:2b",
                "qwen3:8b",
                "qwen3.5:0.8b",
                "deepseek-r1:1.5b"
        );
        List<String> ordered = new ArrayList<>();
        for (String pref : preferredOrder) {
            for (String actual : installed) {
                if (actual.equalsIgnoreCase(pref) || actual.equalsIgnoreCase(pref + ":latest")) {
                    if (!ordered.contains(actual)) {
                        ordered.add(actual);
                    }
                }
            }
        }
        for (String actual : installed) {
            String lower = actual.toLowerCase(Locale.ROOT);
            if (!ordered.contains(actual) && !lower.contains("embed") && !lower.contains("nomic")) {
                ordered.add(actual);
            }
        }
        return ordered;
    }

    public synchronized void ensureLocalModelInCatalog(String modelId, String displayName) {
        if (modelId == null || modelId.isBlank()) {
            return;
        }
        String normalizedId = modelId.trim();
        if (rawCatalog.containsKey(normalizedId)) {
            return;
        }

        String resolvedDisplayName;
        if (displayName != null && !displayName.isBlank()) {
            resolvedDisplayName = displayName.trim();
        } else {
            int lastSlash = normalizedId.lastIndexOf('/');
            resolvedDisplayName = (lastSlash >= 0 && lastSlash + 1 < normalizedId.length())
                    ? normalizedId.substring(lastSlash + 1)
                    : normalizedId;
        }

        CustomModelRequest req = new CustomModelRequest(
                normalizedId,
                resolvedDisplayName,
                "ollama",
                "LOCAL",
                "",
                "",
                List.of()
        );
        applyCustomModel(req, false);
        saveUserSettings();
        log.info("[ModelRegistry] Registered pulled local model '{}' ('{}') in catalog", normalizedId, resolvedDisplayName);
    }

    public synchronized void registerCustomModel(CustomModelRequest req) {
        if (req == null || req.modelId() == null || req.modelId().isBlank()) {
            throw new IllegalArgumentException("modelId must not be null or blank");
        }

        applyCustomModel(req, true);
        saveUserSettings();
        refreshInstalledStatus();

        log.info("[ModelRegistry] Registered custom model '{}' (runtimeType='{}', provider='{}')",
                req.modelId().trim(), req.runtimeType(), req.provider());
    }

    private void applyCustomModel(CustomModelRequest req, boolean assignRoles) {
        if (req == null || req.modelId() == null || req.modelId().isBlank()) {
            return;
        }

        String modelId = req.modelId().trim();
        String displayName = (req.displayName() != null && !req.displayName().isBlank())
                ? req.displayName().trim()
                : modelId;

        List<ModelRole> parsedRoles = new ArrayList<>();
        if (req.roles() != null) {
            for (String roleStr : req.roles()) {
                if (roleStr == null || roleStr.isBlank()) {
                    continue;
                }
                try {
                    parsedRoles.add(ModelRole.valueOf(roleStr.trim().toUpperCase(Locale.ROOT)));
                } catch (IllegalArgumentException ignored) {
                    log.warn("[ModelRegistry] Ignoring unknown role '{}' for custom model '{}'", roleStr, modelId);
                }
            }
        }
        ModelRole primaryRole = parsedRoles.isEmpty() ? ModelRole.CHAT : parsedRoles.get(0);

        boolean isCloud = "CLOUD".equalsIgnoreCase(req.runtimeType());
        String normalizedProvider = null;

        if (isCloud) {
            normalizedProvider = (req.provider() != null && !req.provider().isBlank())
                    ? req.provider().trim().toLowerCase(Locale.ROOT)
                    : "custom-" + modelId.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9-_]", "-");

            if (appConfig.getProviders() != null) {
                AppConfig.CloudProviderConfig cfg = appConfig.getProviders()
                        .computeIfAbsent(normalizedProvider, k -> new AppConfig.CloudProviderConfig());
                cfg.setEnabled(true);
                if (req.baseUrl() != null && !req.baseUrl().isBlank()) {
                    cfg.setBaseUrl(req.baseUrl().trim());
                }
                if (req.apiKey() != null && !req.apiKey().isBlank()) {
                    cfg.setApiKey(req.apiKey().trim());
                }
                cfg.setDefaultModel(modelId);
            }

            if (req.apiKey() != null && !req.apiKey().isBlank()) {
                runtimeApiKeys.put(normalizedProvider, req.apiKey().trim());
            }

            customModelProviders.put(modelId, normalizedProvider);

            rawCatalog.put(modelId, new ModelProfileMetadata(
                    modelId,
                    displayName,
                    primaryRole,
                    ModelTier.TIER_9_CLOUD_PAID,
                    0.0,
                    0.0,
                    0.0,
                    "Custom Cloud API",
                    "Custom cloud model via " + normalizedProvider,
                    HardwareStatus.GREEN_OPTIMAL,
                    true
            ));
        } else {
            customModelProviders.remove(modelId);

            double estimatedVramGb = 4.0;
            double estimatedRamGb = 2.0;
            HardwareStatus compatStatus = hardwareInspectorService.evaluateCompatibility(estimatedVramGb, estimatedRamGb);

            rawCatalog.put(modelId, new ModelProfileMetadata(
                    modelId,
                    displayName,
                    primaryRole,
                    ModelTier.TIER_3_MEDIUM,
                    0.0,
                    estimatedVramGb,
                    estimatedRamGb,
                    "Local Ollama",
                    "Custom local Ollama model",
                    compatStatus,
                    false
            ));
        }

        if (assignRoles && !parsedRoles.isEmpty()) {
            for (ModelRole role : parsedRoles) {
                activeModels.put(role, modelId);
                if (!isCloud && appConfig.getModels() != null) {
                    appConfig.getModels().put(role.name().toLowerCase(Locale.ROOT), modelId);
                }
            }
        }

        CustomModelRequest normalizedReq = new CustomModelRequest(
                modelId,
                displayName,
                isCloud ? normalizedProvider : (req.provider() != null ? req.provider().trim() : "ollama"),
                isCloud ? "CLOUD" : "LOCAL",
                req.baseUrl() != null ? req.baseUrl().trim() : "",
                req.apiKey() != null ? req.apiKey().trim() : "",
                parsedRoles.stream().map(Enum::name).toList()
        );
        customModelsStore.put(modelId, normalizedReq);
    }
}
