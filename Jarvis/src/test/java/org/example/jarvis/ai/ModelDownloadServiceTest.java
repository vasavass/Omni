package org.example.jarvis.ai;

import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import tools.jackson.databind.ObjectMapper;

import static org.junit.jupiter.api.Assertions.*;

class ModelDownloadServiceTest {

    @Test
    void normalizeModelIdentifierHandlesHuggingFaceUrlsAndWhitespace() {
        ModelDownloadService service = new ModelDownloadService(
                new ObjectMapper(),
                Mockito.mock(AgentEventBroadcaster.class),
                Mockito.mock(ModelRegistryService.class)
        );

        assertEquals(
                "hf.co/bartowski/Llama-3.2-3B-Instruct-GGUF:Q4_K_M",
                service.normalizeModelIdentifier("  https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF:Q4_K_M  ")
        );
        assertEquals(
                "hf.co/user/repo",
                service.normalizeModelIdentifier("http://huggingface.co/user/repo/")
        );
        assertEquals(
                "hf.co/user/repo",
                service.normalizeModelIdentifier("https://www.huggingface.co/user/repo")
        );
        assertEquals(
                "qwen3:14b",
                service.normalizeModelIdentifier(" qwen3:14b ")
        );
        assertEquals("", service.normalizeModelIdentifier(null));
    }
}
