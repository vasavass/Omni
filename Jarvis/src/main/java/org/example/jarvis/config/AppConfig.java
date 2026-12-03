package org.example.jarvis.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.util.LinkedHashMap;
import java.util.Map;

@Configuration
@ConfigurationProperties(prefix = "jarvis")
@Data
public class AppConfig {
    private String routingMode = "HYBRID_AUTO";
    private Map<String, String> apps = new LinkedHashMap<>();
    private Map<String, String> models = new LinkedHashMap<>();
    private Map<String, CloudProviderConfig> providers = new LinkedHashMap<>();

    @Data
    public static class CloudProviderConfig {
        private boolean enabled = true;
        private String baseUrl;
        private String apiKey;
        private String defaultModel;
    }
}
