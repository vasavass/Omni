package org.example.jarvis.ai.dto;

public record JarvisResponse(
        String speech,
        String clipboard,
        ActionType action,
        String provider ,
        String query ,
        String language
) {}