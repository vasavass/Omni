package org.example.jarvis.ai;

import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;


@Service
@Slf4j
public class PromptService {
    @Value("classpath:prompts/system_prompt.txt")
    private org.springframework.core.io.Resource systemPromptResource;
    private String systemPrompt;
    @PostConstruct
    public void init() {
        try {
            systemPrompt = new String(systemPromptResource.getInputStream().readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
            log.info("System prompt loaded successfully.");
        } catch (Exception e) {
            log.error("Failed to load system prompt!", e);
            systemPrompt = "You are an AI assistant.";
        }
    }
    public String getSystemPrompt() {
        return systemPrompt;
    }
}
