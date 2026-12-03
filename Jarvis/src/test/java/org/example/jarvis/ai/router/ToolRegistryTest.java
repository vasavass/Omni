package org.example.jarvis.ai.router;

import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ToolRegistryTest {
    @Test
    void testGetAvailableToolsDescription() {
        ActionProvider mockProvider = Mockito.mock(ActionProvider.class);

        Mockito.when(mockProvider.getActionName()).thenReturn("FAKE_ACTION");
        Mockito.when(mockProvider.getDescription()).thenReturn("Fake description for test.");

        ToolRegistry toolRegistry = new ToolRegistry(List.of(mockProvider));

        String result = toolRegistry.getAvailableToolsDescription();

        Assertions.assertTrue(result.contains("FAKE_ACTION"));
        Assertions.assertTrue(result.contains("Fake description for test."));
    }

}