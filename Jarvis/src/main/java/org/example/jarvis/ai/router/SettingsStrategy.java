package org.example.jarvis.ai.router;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.SettingsService;
import org.example.jarvis.ai.dto.ToolResult;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
@Slf4j
public class SettingsStrategy implements ActionProvider {
    @Override
    public String getActionName() {
        return "SETTINGS";
    }

    @Override
    public String getDescription() {
        return "To change language: action MUST BE EXACTLY \"SETTINGS\" (NEVER \"SET_SETTINGS\"), query=\"ru\" or \"en\" or \"lt\".";
    }

    private final SettingsService settingsService;

    @Override
    public boolean supports(String action) {
        return "SETTINGS".equals(action);
    }

    @Override
    public ToolResult execute(String action, String provider, String query, String clipboard) {
        if (query == null || query.isBlank()) {
            return ToolResult.fail("Query parameter is required for action " + action);
        }

        String cleanLang = query.trim().toLowerCase();
        if (cleanLang.length() > 2) {
            cleanLang = cleanLang.substring(0, 2);
        }
        settingsService.setCurrentLanguage(cleanLang);
        log.info("Language dynamically changed to: {}", cleanLang);
        return ToolResult.ok("Language dynamically changed to: " + cleanLang);
    }
}