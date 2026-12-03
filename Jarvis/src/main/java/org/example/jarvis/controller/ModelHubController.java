package org.example.jarvis.controller;

import lombok.Data;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.HardwareInspectorService;
import org.example.jarvis.ai.ModelDownloadService;
import org.example.jarvis.ai.ModelRegistryService;
import org.example.jarvis.ai.dto.ModelProfileMetadata;
import org.example.jarvis.ai.dto.ModelPullRequest;
import org.example.jarvis.ai.dto.ModelRole;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.example.jarvis.ai.dto.CustomModelRequest;

import java.util.Collection;
import java.util.Map;
import java.util.Set;

@Slf4j
@RestController
@RequestMapping("/api/models")
@RequiredArgsConstructor
public class ModelHubController {

    private final HardwareInspectorService hardwareInspectorService;
    private final ModelRegistryService modelRegistryService;
    private final ModelDownloadService modelDownloadService;

    @GetMapping("/hardware")
    public ResponseEntity<Map<String, Object>> getHardware() {
        return ResponseEntity.ok(hardwareInspectorService.getHardwareSummary());
    }

    @GetMapping("/catalog")
    public ResponseEntity<Collection<ModelProfileMetadata>> getCatalog() {
        return ResponseEntity.ok(modelRegistryService.getCatalog());
    }

    @GetMapping("/active")
    public ResponseEntity<Map<ModelRole, String>> getActiveModels() {
        return ResponseEntity.ok(modelRegistryService.getActiveModels());
    }

    @GetMapping("/routing-mode")
    public ResponseEntity<Map<String, String>> getRoutingMode() {
        return ResponseEntity.ok(Map.of("routingMode", modelRegistryService.getRoutingMode()));
    }

    @Data
    public static class SelectModelRequest {
        private String role;
        private String modelId;
    }

    @PostMapping("/select")
    public ResponseEntity<?> selectModel(@RequestBody SelectModelRequest request) {
        if (request.getRole() == null || request.getModelId() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Both role and modelId are required"));
        }
        try {
            ModelRole role = ModelRole.valueOf(request.getRole().toUpperCase());
            modelRegistryService.selectModel(role, request.getModelId());
            return ResponseEntity.ok(Map.of("status", "success", "role", role.name(), "modelId", request.getModelId()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid role: " + request.getRole()));
        }
    }

    @Data
    public static class SelectAllRequest {
        private String modelId;
    }

    @PostMapping("/select-all")
    public ResponseEntity<?> selectModelForAll(@RequestBody SelectAllRequest request) {
        if (request.getModelId() == null || request.getModelId().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "modelId is required"));
        }
        modelRegistryService.selectModelForAllRoles(request.getModelId());
        return ResponseEntity.ok(Map.of(
                "status", "success",
                "modelId", request.getModelId(),
                "activeModels", modelRegistryService.getActiveModels()
        ));
    }

    @Data
    public static class RoutingModeRequest {
        private String mode;
    }

    @PostMapping("/routing-mode")
    public ResponseEntity<?> setRoutingMode(@RequestBody RoutingModeRequest request) {
        if (request.getMode() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "mode is required"));
        }
        modelRegistryService.setRoutingMode(request.getMode());
        return ResponseEntity.ok(Map.of("status", "success", "routingMode", modelRegistryService.getRoutingMode()));
    }

    @Data
    public static class ProviderKeyRequest {
        private String provider;
        private String apiKey;
    }

    @PostMapping("/providers/key")
    public ResponseEntity<?> updateProviderKey(@RequestBody ProviderKeyRequest request) {
        if (request.getProvider() == null || request.getApiKey() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Both provider and apiKey are required"));
        }
        modelRegistryService.updateProviderApiKey(request.getProvider(), request.getApiKey());
        return ResponseEntity.ok(Map.of("status", "success", "provider", request.getProvider()));
    }
    @PostMapping("/custom")
    public ResponseEntity<?> registerCustomModel(@RequestBody CustomModelRequest request) {
        if (request == null || request.modelId() == null || request.modelId().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "modelId is required"));
        }
        try {
            modelRegistryService.registerCustomModel(request);
            return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "modelId", request.modelId().trim(),
                    "activeModels", modelRegistryService.getActiveModels()
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PostMapping("/pull")
    public ResponseEntity<?> pullModel(@RequestBody ModelPullRequest request) {
        if (request == null || request.modelId() == null || request.modelId().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "modelId is required"));
        }
        String normalizedId = modelDownloadService.normalizeModelIdentifier(request.modelId());
        if (normalizedId.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "modelId is required"));
        }

        boolean started = modelDownloadService.startPullAsync(normalizedId, request.displayName());
        if (!started) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                    "status", "conflict",
                    "error", "Already downloading",
                    "modelId", normalizedId
            ));
        }

        return ResponseEntity.accepted().body(Map.of(
                "status", "accepted",
                "modelId", normalizedId
        ));
    }

    @GetMapping("/pull/active")
    public ResponseEntity<Set<String>> getActiveDownloads() {
        return ResponseEntity.ok(modelDownloadService.getActiveDownloads());
    }
}
