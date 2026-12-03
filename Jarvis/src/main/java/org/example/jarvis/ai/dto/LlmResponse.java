package org.example.jarvis.ai.dto;

import java.util.List;

public record LlmResponse(List<Choice> choices) {
}