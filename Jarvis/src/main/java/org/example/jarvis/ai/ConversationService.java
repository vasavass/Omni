package org.example.jarvis.ai;

import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.dto.LlmMessage;
import org.example.jarvis.ai.dto.ToolResult;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
public class ConversationService {

    /** Sliding window: 16 сообщений, чтобы цепочка из 4 шагов ReAct не стёрла исходный вопрос пользователя. */
    private static final int MAX_HISTORY_SIZE = 16;

    private final Map<String, List<LlmMessage>> memory = new ConcurrentHashMap<>();

    public List<LlmMessage> getContext(String sessionId, String systemPrompt, String userText) {
        List<LlmMessage> llmMessages = memory.computeIfAbsent(sessionId, k -> new ArrayList<>());
        synchronized (llmMessages) {
            if (llmMessages.isEmpty()) {
                llmMessages.add(new LlmMessage("system", systemPrompt));
            }
            llmMessages.add(new LlmMessage("user", userText));
            while (llmMessages.size() > MAX_HISTORY_SIZE) {
                llmMessages.remove(1);
                llmMessages.remove(1);
            }
            return new ArrayList<>(llmMessages);
        }
    }

    public void saveAssistantResponse(String sessionId, String aiAnswer) {
        List<LlmMessage> llmMessages = memory.get(sessionId);
        if (llmMessages != null) {
            synchronized (llmMessages) {
                llmMessages.add(new LlmMessage("assistant", aiAnswer));
            }
        } else {
            log.error("Memory not found for session: {}", sessionId);
        }
    }

    /**
     * Записывает результат выполнения инструмента (Observation) в историю.
     * Роль "user" — чтобы модель воспринимала это как входящий отчёт от окружения.
     */
    public void saveToolObservation(String sessionId, String actionName, ToolResult result) {
        List<LlmMessage> history = memory.get(sessionId);
        if (history == null) {
            log.error("Cannot save tool observation. Memory not found for session: {}", sessionId);
            return;
        }

        boolean success = result != null && result.success();
        String message = result != null ? result.message() : "Tool returned no result.";

        String observationText = String.format(
                "[TOOL_RESULT for %s]: Success=%s | Message=%s\n" +
                        "INSTRUCTION: Analyze this tool result. If the user's original request requires another step/tool, output the JSON for the next action. If the entire request is now complete, you MUST set \"action\": \"UNKNOWN\" and summarize what you did in \"speech\".",
                actionName, success, message
        );

        synchronized (history) {
            history.add(new LlmMessage("user", observationText));
        }
        log.info("[ReAct] Observation saved for action {}", actionName);
    }

    /**
     * Возвращает копию текущей истории БЕЗ добавления нового вопроса пользователя.
     * Используется на шагах 2..N цикла ReAct.
     */
    public List<LlmMessage> getCurrentHistory(String sessionId) {
        List<LlmMessage> history = memory.get(sessionId);
        if (history == null) {
            log.warn("History not found for session: {}", sessionId);
            return new ArrayList<>();
        }
        synchronized (history) {
            return new ArrayList<>(history);
        }
    }
}