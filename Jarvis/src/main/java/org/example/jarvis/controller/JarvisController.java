package org.example.jarvis.controller;

import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.AgentEventBroadcaster;
import org.example.jarvis.ai.JarvisAiWorker;
import org.example.jarvis.ai.ModelRegistryService;
import org.example.jarvis.ai.dto.CommandRequest;
import org.example.jarvis.ai.dto.ToolResult;
import org.example.jarvis.ai.router.AppLauncherStrategy;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.Map;
import java.util.concurrent.CompletableFuture;

@Slf4j
@RestController
@RequestMapping("/api/jarvis")
@RequiredArgsConstructor
public class JarvisController {

    private final JarvisAiWorker jarvisAiWorker;
    private final AgentEventBroadcaster eventBroadcaster;
    private final ModelRegistryService modelRegistryService;
    private final AppLauncherStrategy appLauncherStrategy;

    @PostMapping("/command")
    public ResponseEntity<String> receiveCommandFromCpp(@RequestBody CommandRequest request) {
        log.info("Received command from C++ Engine: {}", request.text());
        if (request.text() == null || request.text().trim().isEmpty()) {
            return ResponseEntity.badRequest().body("Text is empty");
        }
        CompletableFuture.runAsync(() -> {
            jarvisAiWorker.processTextCommand(request.text(), "CPP_ENGINE_SESSION");
        });

        return ResponseEntity.ok("Command accepted by Java Core");
    }

    @GetMapping(value = "/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamEvents() {
        return eventBroadcaster.subscribe();
    }

    @GetMapping("/apps")
    public ResponseEntity<Map<String, String>> getWhitelistedApps() {
        return ResponseEntity.ok(modelRegistryService.getWhitelistedApps());
    }

    @Data
    public static class AppWhitelistRequest {
        private String alias;
        private String path;
    }

    @PostMapping("/apps")
    public ResponseEntity<?> upsertWhitelistedApp(@RequestBody AppWhitelistRequest request) {
        if (request == null || request.getAlias() == null || request.getAlias().isBlank()
                || request.getPath() == null || request.getPath().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Both alias and path are required"));
        }
        try {
            Map<String, String> updated = modelRegistryService.upsertWhitelistedApp(
                    request.getAlias(),
                    request.getPath()
            );
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "apps", updated
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/apps/{alias}")
    public ResponseEntity<Map<String, Object>> removeWhitelistedApp(@PathVariable String alias) {
        Map<String, String> updated = modelRegistryService.removeWhitelistedApp(alias);
        return ResponseEntity.ok(Map.of(
                "status", "success",
                "apps", updated
        ));
    }

    @PostMapping("/apps/{alias}/launch")
    public ResponseEntity<Map<String, Object>> testLaunchWhitelistedApp(@PathVariable String alias) {
        ToolResult result = appLauncherStrategy.execute("OPEN_APP", "WINDOWS", alias, "");
        if (result.success()) {
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "message", result.message()
            ));
        }
        return ResponseEntity.badRequest().body(Map.of(
                "status", "error",
                "error", result.message()
        ));
    }
}
