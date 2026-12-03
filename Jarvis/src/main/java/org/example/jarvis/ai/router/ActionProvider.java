package org.example.jarvis.ai.router;
import  org.example.jarvis.ai.dto.ToolResult;

public interface ActionProvider {
    boolean supports(String action);
    ToolResult execute(String action, String provider, String query, String clipboard);
    String getActionName();
    String getDescription();
}