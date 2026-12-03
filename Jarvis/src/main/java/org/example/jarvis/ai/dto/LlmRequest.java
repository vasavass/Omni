package org.example.jarvis.ai.dto;

import java.util.List;

public record LlmRequest(String model , List<LlmMessage> messages, Object  format) {

}
