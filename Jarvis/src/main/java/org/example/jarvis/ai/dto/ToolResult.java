package org.example.jarvis.ai.dto;

public record ToolResult(boolean success , String message , Object data) {
    public static ToolResult ok(String message){
        return new ToolResult(true, message, null);
    }
    public static ToolResult fail(String message){
        return new  ToolResult(false, message, null);
    }
}
