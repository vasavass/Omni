package org.example.jarvis.ai.router;

import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.dto.ToolResult;
import org.springframework.stereotype.Component;

import java.awt.*;
import java.awt.datatransfer.StringSelection;
import java.awt.event.KeyEvent;

@Slf4j
@Component
public class ClipboardStrategy implements ActionProvider {
    @Override
    public String getActionName() {
        return "COPY";
    }

    @Override
    public String getDescription() {
        return "To copy text: action=\"COPY\", provider=\"WINDOWS\", clipboard=\"text to copy\".";
    }

    @Override
    public boolean supports(String action) {
        return "COPY".equals(action);
    }

    @Override
    public ToolResult execute(String action, String provider, String query, String clipboard) {
        if (clipboard == null || clipboard.isBlank()) {
            return ToolResult.fail("Clipboard parameter is empty. Provide text in 'clipboard' field.");
        }

        try {
            StringSelection selection = new StringSelection(clipboard);

            Toolkit.getDefaultToolkit()
                    .getSystemClipboard()
                    .setContents(selection, null);

            log.info("Payload copied to clipboard!");

            Robot robot = new Robot();

            robot.delay(500);

            robot.keyPress(KeyEvent.VK_CONTROL);
            robot.keyPress(KeyEvent.VK_V);
            robot.keyRelease(KeyEvent.VK_V);
            robot.keyRelease(KeyEvent.VK_CONTROL);
            return ToolResult.ok("Payload copied to clipboard and pasted (" + clipboard.length() + " chars).");

        } catch (Exception e) {
            log.error("Failed to copy payload to clipboard", e);
            return ToolResult.fail("Failed to copy: " + e.getMessage());
        }
    }
}