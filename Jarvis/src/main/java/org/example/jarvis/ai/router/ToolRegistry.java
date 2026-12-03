package org.example.jarvis.ai.router;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ToolRegistry {

    private final List<ActionProvider> actionProviders;

    public String getAvailableToolsDescription() {
        StringBuilder builder = new StringBuilder();
        builder.append("AVAILABLE ACTIONS:\n");

        for (ActionProvider provider : actionProviders) {
            builder.append("- ")
                    .append(provider.getActionName())
                    .append(": ")
                    .append(provider.getDescription())
                    .append("\n");
        }

        builder.append("\nREACT AGENT RULE: You can execute tools step-by-step. After each tool execution, you will receive a [TOOL_RESULT]. If another action is needed to fulfill the user's request, call the next tool. When all actions are finished, set action=\"UNKNOWN\" and give your final answer in 'speech'.\n");

        return builder.toString();
    }
}