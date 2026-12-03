package org.example.jarvis.ai;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.dto.LlmMessage;
import org.example.jarvis.config.AppConfig;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Service
@Slf4j
@RequiredArgsConstructor
public class LlmService {

    private final RestTemplate restTemplate;
    private final AppConfig appConfig;
    private final ModelRegistryService modelRegistryService;
    private final ObjectMapper objectMapper;

    private final RestTemplate cloudRestTemplate = createCloudRestTemplate();
    private final Map<String, Instant> providerCooldowns = new ConcurrentHashMap<>();

    private static final List<String> CLOUD_PRIORITY = List.of(
            "nvidia",
            "groq",
            "nvidia-nemotron",
            "gemini"
    );

    private static RestTemplate createCloudRestTemplate() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(3000);
        factory.setReadTimeout(8000);
        return new RestTemplate(factory);
    }

    public String askOllama(List<LlmMessage> messages, Object schema, String modelName) {
        String routingMode = modelRegistryService.getRoutingMode();

        if ("HYBRID_AUTO".equalsIgnoreCase(routingMode)) {
            String cloudAnswer = tryCloudProviders(messages, modelName);
            if (cloudAnswer != null) {
                return cloudAnswer;
            }
        }

        // Fallback to local Ollama
        return executeLocalOllama(messages, schema, modelName);
    }

    public String askOllama(List<LlmMessage> messages, String modelName) {
        return askOllama(messages, null, modelName);
    }

    private String tryCloudProviders(List<LlmMessage> messages, String requestedModelName) {
        if (requestedModelName != null && modelRegistryService.isCloudModelId(requestedModelName)) {
            String targetProvider = modelRegistryService.resolveCloudProviderForModel(requestedModelName);
            if (targetProvider != null) {
                String directResult = callCloudProvider(targetProvider, requestedModelName, messages);
                if (directResult != null) {
                    return directResult;
                }
            }
        }

        Set<String> providerOrder = new LinkedHashSet<>(CLOUD_PRIORITY);
        if (appConfig.getProviders() != null) {
            providerOrder.addAll(appConfig.getProviders().keySet());
        }

        for (String providerName : providerOrder) {
            AppConfig.CloudProviderConfig cfg = appConfig.getProviders().get(providerName);
            if (cfg == null) {
                continue;
            }
            String result = callCloudProvider(providerName, cfg.getDefaultModel(), messages);
            if (result != null) {
                return result;
            }
        }
        return null;
    }

    private String callCloudProvider(String providerName, String modelToUse, List<LlmMessage> messages) {
        AppConfig.CloudProviderConfig cfg = appConfig.getProviders().get(providerName);
        if (cfg == null || !cfg.isEnabled() || cfg.getBaseUrl() == null || cfg.getBaseUrl().isBlank()) {
            return null;
        }

        String apiKey = modelRegistryService.getEffectiveApiKey(providerName);
        if (apiKey == null || apiKey.isBlank()) {
            return null;
        }

        String cooldownKey = providerName + ":" + modelToUse;
        Instant cooldownUntil = providerCooldowns.get(cooldownKey);
        if (cooldownUntil != null) {
            if (Instant.now().isBefore(cooldownUntil)) {
                return null;
            } else {
                providerCooldowns.remove(cooldownKey);
            }
        }

        try {
            String baseUrl = cfg.getBaseUrl().trim();
            String endpoint = baseUrl.endsWith("/chat/completions") ? baseUrl :
                    (baseUrl.endsWith("/") ? baseUrl + "chat/completions" : baseUrl + "/chat/completions");

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.setBearerAuth(apiKey);

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("model", modelToUse);
            payload.put("messages", messages);
            payload.put("temperature", 0.3);

            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(payload, headers);
            ResponseEntity<String> response = cloudRestTemplate.postForEntity(endpoint, entity, String.class);

            if (response.getBody() != null) {
                JsonNode root = objectMapper.readTree(response.getBody());
                JsonNode contentNode = root.path("choices").path(0).path("message").path("content");
                if (!contentNode.isMissingNode() && !contentNode.isNull()) {
                    String content = stripThinkingTags(contentNode.asText());
                    if (!content.isBlank()) {
                        log.info("[Cloud AI] Answered via provider='{}', model='{}'", providerName, modelToUse);
                        return content;
                    }
                }
            }
        } catch (Exception e) {
            providerCooldowns.put(cooldownKey, Instant.now().plusSeconds(60));
            log.warn("[Cloud Failover] Provider '{}' (model='{}') failed/rate-limited ({}). Switching to next provider...",
                    providerName, modelToUse, e.getMessage());
        }
        return null;
    }

    private String executeLocalOllama(List<LlmMessage> messages, Object schema, String modelName) {
        String primaryModel = modelName;
        if (primaryModel == null || primaryModel.isBlank() || modelRegistryService.isCloudModelId(primaryModel)) {
            primaryModel = appConfig.getModels().getOrDefault("chat", "qwen3:4b-instruct");
        }

        Set<String> candidatesSet = new LinkedHashSet<>();
        candidatesSet.add(primaryModel);
        candidatesSet.addAll(modelRegistryService.getInstalledLocalFallbackModels());

        List<String> candidates = new ArrayList<>(candidatesSet);
        int maxAttempts = Math.min(3, candidates.size());

        for (int i = 0; i < maxAttempts; i++) {
            String candidate = candidates.get(i);
            try {
                Map<String, Object> ollamaBody = new LinkedHashMap<>();
                ollamaBody.put("model", candidate);
                ollamaBody.put("messages", messages);
                ollamaBody.put("stream", false);
                ollamaBody.put("think", false);
                ollamaBody.put("keep_alive", "15m");
                ollamaBody.put("options", Map.of(
                        "num_ctx", 4096,
                        "temperature", 0.2,
                        "num_predict", schema != null ? 400 : 2048
                ));
                if (schema != null) {
                    ollamaBody.put("format", schema);
                }

                HttpHeaders llmHeaders = new HttpHeaders();
                llmHeaders.setContentType(MediaType.APPLICATION_JSON);
                HttpEntity<Map<String, Object>> llmEntity = new HttpEntity<>(ollamaBody, llmHeaders);

                ResponseEntity<String> responseLlm = restTemplate.postForEntity(
                        "http://localhost:11434/api/chat",
                        llmEntity,
                        String.class
                );

                if (responseLlm.getBody() != null) {
                    JsonNode root = objectMapper.readTree(responseLlm.getBody());
                    String rawContent = root.path("message").path("content").asText("");
                    if (rawContent.isBlank()) {
                        rawContent = root.path("choices").path(0).path("message").path("content").asText("");
                    }
                    String cleaned = stripThinkingTags(rawContent);
                    if (!cleaned.isBlank()) {
                        log.info("[Local AI] Answered via Ollama, model='{}' (num_ctx=4096)", candidate);
                        return cleaned;
                    }
                }
            } catch (Exception e) {
                log.warn("[Local AI] Model '{}' failed ({}). Trying next installed local model if available...",
                        candidate, e.getMessage());
            }
        }

        log.error("All local Ollama model attempts failed for candidates={}", candidates.subList(0, maxAttempts));
        if (schema != null) {
            return "{\"speech\": \"Please make sure Ollama is running and has a lightweight local model installed, sir.\", \"clipboard\": \"\", \"action\": \"UNKNOWN\", \"provider\": \"UNKNOWN\", \"query\": \"\", \"language\": \"en\"}";
        } else {
            return "# Error generating code";
        }
    }

    private String stripThinkingTags(String text) {
        if (text == null) {
            return "";
        }
        return text.replaceAll("(?s)<think>.*?</think>", "").trim();
    }
}
