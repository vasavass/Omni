package org.example.jarvis.ai;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Stream;

@Slf4j
@Service
@RequiredArgsConstructor
public class ModelDownloadService {

    private static final String OLLAMA_PULL_URL = "http://localhost:11434/api/pull";
    private static final long SSE_THROTTLE_MS = 300L;

    private final ObjectMapper objectMapper;
    private final AgentEventBroadcaster eventBroadcaster;
    private final ModelRegistryService modelRegistryService;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    private final Set<String> activeDownloads = ConcurrentHashMap.newKeySet();

    public String normalizeModelIdentifier(String rawModelId) {
        if (rawModelId == null) {
            return "";
        }
        String trimmed = rawModelId.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT);

        if (lower.startsWith("https://huggingface.co/")) {
            trimmed = "hf.co/" + trimmed.substring("https://huggingface.co/".length());
        } else if (lower.startsWith("http://huggingface.co/")) {
            trimmed = "hf.co/" + trimmed.substring("http://huggingface.co/".length());
        } else if (lower.startsWith("https://www.huggingface.co/")) {
            trimmed = "hf.co/" + trimmed.substring("https://www.huggingface.co/".length());
        } else if (lower.startsWith("http://www.huggingface.co/")) {
            trimmed = "hf.co/" + trimmed.substring("http://www.huggingface.co/".length());
        } else if (lower.startsWith("https://hf.co/")) {
            trimmed = "hf.co/" + trimmed.substring("https://hf.co/".length());
        } else if (lower.startsWith("http://hf.co/")) {
            trimmed = "hf.co/" + trimmed.substring("http://hf.co/".length());
        }

        while (trimmed.endsWith("/")) {
            trimmed = trimmed.substring(0, trimmed.length() - 1);
        }

        return trimmed;
    }

    public boolean startPullAsync(String rawModelId, String displayName) {
        String modelId = normalizeModelIdentifier(rawModelId);
        if (modelId.isBlank()) {
            throw new IllegalArgumentException("modelId must not be null or blank");
        }

        if (!activeDownloads.add(modelId)) {
            log.info("[ModelDownload] Model '{}' is already being downloaded", modelId);
            return false;
        }

        CompletableFuture.runAsync(() -> executePull(modelId, displayName));
        return true;
    }

    public Set<String> getActiveDownloads() {
        return new LinkedHashSet<>(activeDownloads);
    }

    private void executePull(String modelId, String displayName) {
        try {
            log.info("[ModelDownload] Starting pull for model '{}'", modelId);
            broadcastProgress(modelId, "starting", 0, 0L, 0L, false, null);

            String requestBody = objectMapper.writeValueAsString(Map.of(
                    "name", modelId,
                    "stream", true
            ));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(OLLAMA_PULL_URL))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(requestBody, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<Stream<String>> response = httpClient.send(request, HttpResponse.BodyHandlers.ofLines());
            int statusCode = response.statusCode();

            long finalTotal = 0L;
            try (Stream<String> lines = response.body()) {
                if (statusCode < 200 || statusCode >= 300) {
                    String errorMsg = "Ollama HTTP " + statusCode;
                    log.warn("[ModelDownload] Failed to pull '{}': {}", modelId, errorMsg);
                    broadcastProgress(modelId, "error", -1, 0L, 0L, true, errorMsg);
                    return;
                }

                String lastStatus = "starting";
                int lastPercent = 0;
                long lastBroadcastTimeMs = System.currentTimeMillis();

                Iterator<String> iterator = lines.iterator();
                while (iterator.hasNext()) {
                    String line = iterator.next();
                    if (line == null || line.isBlank()) {
                        continue;
                    }

                    JsonNode node = objectMapper.readTree(line);

                    JsonNode errorNode = node.get("error");
                    if (errorNode != null && !errorNode.isNull() && !errorNode.asText("").isBlank()) {
                        throw new IllegalStateException(errorNode.asText());
                    }

                    String status = node.path("status").asText("downloading");
                    if ("success".equalsIgnoreCase(status)) {
                        continue;
                    }
                    long total = node.path("total").asLong(0L);
                    long completed = node.path("completed").asLong(0L);
                    if (total > 0L) {
                        finalTotal = total;
                    }

                    int percent = (total > 0L) ? (int) Math.min(100L, (completed * 100L) / total) : -1;

                    long now = System.currentTimeMillis();
                    boolean statusChanged = !Objects.equals(status, lastStatus);
                    boolean percentChanged = (percent != lastPercent)
                            && (percent < 0 || lastPercent < 0 || Math.abs(percent - lastPercent) >= 1);
                    boolean timeElapsed = (now - lastBroadcastTimeMs) >= SSE_THROTTLE_MS;

                    if (statusChanged || percentChanged || timeElapsed) {
                        broadcastProgress(modelId, status, percent, completed, total, false, null);
                        lastStatus = status;
                        lastPercent = percent;
                        lastBroadcastTimeMs = now;
                    }
                }
            }

            modelRegistryService.ensureLocalModelInCatalog(modelId, displayName);
            modelRegistryService.refreshInstalledStatus();

            broadcastProgress(modelId, "success", 100, finalTotal, finalTotal, true, null);
            log.info("[ModelDownload] Successfully pulled model '{}'", modelId);
        } catch (Exception e) {
            if (e instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            String errMsg = (e.getMessage() != null && !e.getMessage().isBlank())
                    ? e.getMessage()
                    : e.getClass().getSimpleName();
            log.error("[ModelDownload] Error while pulling model '{}': {}", modelId, errMsg, e);
            broadcastProgress(modelId, "error", -1, 0L, 0L, true, errMsg);
        } finally {
            activeDownloads.remove(modelId);
        }
    }

    private void broadcastProgress(
            String modelId,
            String status,
            int percent,
            long completed,
            long total,
            boolean done,
            String error
    ) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("modelId", modelId);
        payload.put("status", status);
        payload.put("percent", percent);
        payload.put("completed", completed);
        payload.put("total", total);
        payload.put("done", done);
        if (error != null) {
            payload.put("error", error);
        }
        payload.put("timestamp", System.currentTimeMillis());

        eventBroadcaster.broadcast("MODEL_PULL_PROGRESS", payload);
    }
}
