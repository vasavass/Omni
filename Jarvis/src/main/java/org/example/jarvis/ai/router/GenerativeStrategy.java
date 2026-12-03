package org.example.jarvis.ai.router;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.CodeGenerationService;
import org.example.jarvis.config.AppConfig;
import org.springframework.stereotype.Component;
import org.example.jarvis.ai.dto.ToolResult;

import java.awt.*;
import java.awt.datatransfer.StringSelection;
import java.awt.event.KeyEvent;

@Slf4j
@Component
@RequiredArgsConstructor
public class GenerativeStrategy implements ActionProvider  {
    @Override
    public String getActionName() {
        return "GENERATE";
    }

    @Override
    public String getDescription() {
        return "To write/generate code: action=\"GENERATE\", provider=\"notepad\" (or UNKNOWN for active window), query=\"what to generate (e.g. python snake game)\".";
    }

    private final AppConfig appConfig;
    private final CodeGenerationService codeGenerationService;
    @Override
    public boolean supports(String action) {
        return "GENERATE".equals(action);
    }
    @Override
    public ToolResult execute(String action, String provider, String query, String clipboard) {
        try {
            if (provider != null && !provider.isBlank() && !provider.equalsIgnoreCase("UNKNOWN")) {
                String executablePath = appConfig.getApps().get(provider.toLowerCase());
                if (executablePath == null) {
                    log.error("Unknown app alias: {}", provider);
                    return ToolResult.fail("Unknown app alias: " + provider);
                }
                new ProcessBuilder(executablePath).start();
                log.info("Executing app: {}", executablePath);
                Thread.sleep(1500);
            }
            String generatedCode = codeGenerationService.generateCode(query);

            if (generatedCode == null || generatedCode.isBlank()) {
                log.warn("Generated code is empty.");
                return ToolResult.fail("Generated code is empty.");
            }
            StringSelection selection = new StringSelection(generatedCode);

            Toolkit.getDefaultToolkit().getSystemClipboard().setContents(selection, null);
            Thread.sleep(150);
            Robot robot = new Robot();
            robot.keyPress(KeyEvent.VK_CONTROL);
            robot.keyPress(KeyEvent.VK_V);
            robot.delay(50);
            robot.keyRelease(KeyEvent.VK_V);
            robot.keyRelease(KeyEvent.VK_CONTROL);

            log.info("Code injected and pasted successfully.");
            return ToolResult.ok("Code generated and pasted successfully into " + provider );
        } catch (Exception e) {
            e.printStackTrace();
            return ToolResult.fail("Code generation failed: " + e.getMessage());
        }
    }



}
