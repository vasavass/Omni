package org.example.jarvis.ai.router;

import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.dto.ToolResult;
import org.springframework.stereotype.Component;

@Slf4j
@Component
public class SystemCommandStrategy implements ActionProvider {
    @Override
    public String getActionName() {
        return "SYSTEM_CMD";
    }

    @Override
    public String getDescription() {
        return "Controls OS system. To set volume, query MUST BE 'VOL_XX' (e.g. VOL_40). To mute, query='MUTE'. To minimize all, query='MINIMIZE_ALL'. To maximize all, query='MAXIMIZE_ALL'.";
    }

    @Override
    public boolean supports(String action) {
        return "SYSTEM_CMD".equals(action);
    }

    @Override
    public ToolResult execute(String action, String provider, String query, String clipboard) {
        if (query == null || query.isBlank()) {
            return ToolResult.fail("Query parameter is required for action " + action);
        }

        String cmd = query.trim();

        try {
            if (cmd.startsWith("VOL_")) {
                try {
                    String volStr = cmd.split("_")[1];
                    int volumeLevel = Integer.parseInt(volStr);
                    int nircmdValue = (int) (volumeLevel * 655.35);
                    new ProcessBuilder("nircmd.exe", "setsysvolume", String.valueOf(nircmdValue)).start();

                    log.info("Volume set to {}%", volumeLevel);
                    return ToolResult.ok("Volume set to " + volumeLevel + "%");

                } catch (Exception ex) {
                    log.error("Failed to parse volume: {}", cmd);
                    return ToolResult.fail("Failed to parse volume: " + cmd);
                }

            } else {

                switch (cmd) {

                    case "MUTE":
                        new ProcessBuilder("powershell.exe", "-c", "(new-object -com wscript.shell).SendKeys([char]173)").start();
                        break;

                    case "MINIMIZE_ALL":
                        new ProcessBuilder("powershell.exe", "-Command", "(new-object -com shell.application).minimizeall()").start();
                        break;

                    case "MAXIMIZE_ALL":
                        new ProcessBuilder("powershell.exe", "-Command", "(new-object -com shell.application).Windows() | ForEach-Object { $_.WindowState = 3 }").start();
                        break;

                    default:
                        return ToolResult.fail("Unknown system command: " + cmd);
                }
                return ToolResult.ok("Command: " + cmd);
            }

        } catch (Exception e) {
            log.error("Failed to execute system command: {}", cmd, e);
            return ToolResult.fail("Failed to execute: " + cmd);
        }
    }
}