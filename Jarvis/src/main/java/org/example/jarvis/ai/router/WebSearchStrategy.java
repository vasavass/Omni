
package org.example.jarvis.ai.router;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.dto.ToolResult;
import org.springframework.stereotype.Component;

import java.awt.Desktop;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

@Slf4j
@Component
@RequiredArgsConstructor
public class WebSearchStrategy implements ActionProvider {

    @Override
    public String getActionName() {
        return "SEARCH";
    }

    @Override
    public String getDescription() {
        return "Searches the web or YouTube. Put the search request in the 'query' field and 'GOOGLE', 'YOUTUBE' or 'SPOTIFY' in the 'provider' field.";
    }

    @Override
    public boolean supports(String action) {
        return "SEARCH".equalsIgnoreCase(action)
                || "PLAY_FIRST".equalsIgnoreCase(action);
    }

    @Override
    public ToolResult execute(
            String action,
            String provider,
            String query,
            String clipboard
    ) {
        try {
            if (action == null || provider == null || query == null || query.isBlank()) {
                return ToolResult.fail("Action, provider and query are required.");
            }

            String safeQuery = URLEncoder.encode(query, StandardCharsets.UTF_8);
            String finalUrl;

            switch (provider.toUpperCase(Locale.ROOT)) {
                case "YOUTUBE":
                    if ("PLAY_FIRST".equalsIgnoreCase(action)) {
                        finalUrl = "https://duckduckgo.com/?q=!ducky+youtube+" + safeQuery;
                    } else {
                        finalUrl = "https://www.youtube.com/results?search_query=" + safeQuery;
                    }
                    break;

                case "SPOTIFY":
                    finalUrl = "https://open.spotify.com/search/" + safeQuery;
                    break;

                case "GOOGLE":
                    finalUrl = "https://www.google.com/search?q=" + safeQuery;
                    break;

                default:
                    return ToolResult.fail("Unsupported search provider: " + provider);
            }

            if (!Desktop.isDesktopSupported() || !Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
                return ToolResult.fail("Opening a browser is not supported on this system.");
            }

            Desktop.getDesktop().browse(new URI(finalUrl));
            return new ToolResult(true, "Opened browser for query: " + query, finalUrl);
        } catch (Exception e) {
            log.error("Web search failed for query: {}", query, e);
            return ToolResult.fail("Web search failed: " + e.getMessage());
        }
    }
}
