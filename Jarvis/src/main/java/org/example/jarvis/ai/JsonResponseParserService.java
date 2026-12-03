package org.example.jarvis.ai;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.dto.ActionType;
import org.example.jarvis.ai.dto.JarvisResponse;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

@Slf4j
@Service
@RequiredArgsConstructor
public class JsonResponseParserService {
    private final ObjectMapper objectMapper;

    public JarvisResponse parse(String rawJson) {
        try {
            String sanitized = rawJson.replace("\\'", "'");


            int start = sanitized.indexOf('{');
            int end = sanitized.lastIndexOf('}');

            if (start >= 0 && end >= 0 && start < end) {
                sanitized = sanitized.substring(start, end + 1);
            } else {
                log.warn("NO JSON. STRART & END NOT FOUND.");
                return createFallback();
            }

            sanitized = sanitized.replace("\"action\": \"\"", "\"action\": \"UNKNOWN\"");
            sanitized = sanitized.replace("\"provider\": \"\"", "\"provider\": \"UNKNOWN\"");
            sanitized = sanitized.replace("\"action\":\"\"", "\"action\":\"UNKNOWN\"");
            sanitized = sanitized.replace("\"provider\":\"\"", "\"provider\":\"UNKNOWN\"");

            return objectMapper.readValue(sanitized, JarvisResponse.class);

        } catch (Exception e) {
            log.error("Error parsing JSON LLM response", e);
            return createFallback();
        }
    }

    private JarvisResponse createFallback() {
        return new JarvisResponse(
                "I encountered an error understanding that.",
                "",
                ActionType.PARSE_ERROR,
                "",
                "",
                ""
        );
    }
}