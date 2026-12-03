package org.example.jarvis.ai.router;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.dto.ToolResult;
import org.example.jarvis.config.AppConfig;
import org.springframework.stereotype.Component;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class AppLauncherStrategy implements ActionProvider {

    private static final Map<String, String> NATURAL_SYNONYMS = buildSynonyms();

    private static Map<String, String> buildSynonyms() {
        Map<String, String> map = new LinkedHashMap<>();
        map.put("блокнот", "notepad");
        map.put("ноутпад", "notepad");
        map.put("калькулятор", "calculator");
        map.put("calc", "calculator");
        map.put("проводник", "explorer");
        map.put("файлы", "explorer");
        map.put("браузер", "brave");
        map.put("browser", "brave");
        map.put("диспетчер задач", "taskmgr");
        map.put("task manager", "taskmgr");
        map.put("терминал", "cmd");
        map.put("консоль", "cmd");
        map.put("command prompt", "cmd");
        map.put("пейнт", "paint");
        map.put("mspaint", "paint");
        map.put("телеграм", "telegram");
        map.put("телегу", "telegram");
        map.put("дискорд", "discord");
        map.put("стим", "steam");
        return map;
    }

    private final AppConfig appConfig;

    @Override
    public String getActionName() {
        return "OPEN_APP";
    }

    @Override
    public String getDescription() {
        String aliases = (appConfig.getApps() != null && !appConfig.getApps().isEmpty())
                ? String.join(", ", appConfig.getApps().keySet())
                : "notepad, calculator";
        return "Opens whitelisted local PC programs. Put one of these EXACT aliases in the 'query' field: [" + aliases + "].";
    }

    @Override
    public boolean supports(String action) {
        return "OPEN_APP".equals(action);
    }

    public String resolveCanonicalAlias(String rawAlias) {
        if (rawAlias == null || rawAlias.isBlank() || appConfig.getApps() == null) {
            return null;
        }
        String candidate = rawAlias.trim().toLowerCase(Locale.ROOT);
        if (candidate.endsWith(".exe")) {
            candidate = candidate.substring(0, candidate.length() - 4).trim();
        }
        if (appConfig.getApps().containsKey(candidate)) {
            return candidate;
        }
        String mapped = NATURAL_SYNONYMS.get(candidate);
        if (mapped != null && appConfig.getApps().containsKey(mapped)) {
            return mapped;
        }
        return null;
    }

    @Override
    public ToolResult execute(String action, String provider, String query, String clipboard) {
        if (query == null || query.isBlank()) {
            return ToolResult.fail("Query parameter is required for action " + action);
        }

        try {
            String canonical = resolveCanonicalAlias(query);
            String executablePath = canonical != null ? appConfig.getApps().get(canonical) : null;

            if (executablePath == null) {
                log.info("App '{}' is not in whitelist. Allowed: {}", query, appConfig.getApps().keySet());
                return ToolResult.fail("App '" + query + "' is not in the whitelist. Allowed aliases: "
                        + appConfig.getApps().keySet());
            }
            if (clipboard != null && !clipboard.isEmpty()) {
                Path filePath = Paths.get("jarvis_output.txt");
                Files.writeString(filePath, clipboard);
                new ProcessBuilder(executablePath, filePath.toAbsolutePath().toString()).start();
                log.info("Payload written to disk and opened via '{}'.", canonical);
                return ToolResult.ok("Payload written to disk and opened via " + canonical + ".");
            } else {
                new ProcessBuilder(executablePath).start();
                log.info("Executing whitelisted app '{}': {}", canonical, executablePath);
                return ToolResult.ok("Successfully launched app: " + canonical);
            }
        } catch (Exception e) {
            log.error("Failed to launch app: {}", query, e);
            return ToolResult.fail("Failed to launch app: " + e.getMessage());
        }
    }
}
