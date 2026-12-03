package org.example.jarvis.ai;

import lombok.RequiredArgsConstructor;
import org.example.jarvis.ai.dto.LlmMessage;
import org.example.jarvis.ai.dto.ModelRole;
import org.springframework.stereotype.Service;
import java.util.List;

@RequiredArgsConstructor
@Service
public class CodeGenerationService {
    private final ModelRegistryService modelRegistryService;
    private final LlmService llmService;

    public String generateCode(String prompt) {
        LlmMessage systemMsg = new LlmMessage(
                "system",
                "You are an expert Senior Developer. Write only the requested code. DO NOT wrap it in JSON. DO NOT write explanations. Just raw code."
        );
        LlmMessage userMsg = new LlmMessage("user", prompt);
        List<LlmMessage> messages = List.of(systemMsg, userMsg);
        return llmService.askOllama(messages, modelRegistryService.getActiveModelForRole(ModelRole.CODER));
    }
}
