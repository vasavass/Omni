package org.example.jarvis.ai.dto;

import java.util.List;

public record CustomModelRequest(
        String modelId,
        String displayName,
        String provider,
        String runtimeType,
        String baseUrl,
        String apiKey,
        List<String> roles
) {
}
