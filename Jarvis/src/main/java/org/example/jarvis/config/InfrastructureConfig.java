package org.example.jarvis.config;


import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestTemplate;

@Configuration
public class InfrastructureConfig {

    @Bean
    public RestTemplate restTemplate(){
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(4000);
        factory.setReadTimeout(45000);
        return new RestTemplate(factory);

    }

    @Bean
    public tools.jackson.databind.ObjectMapper objectMapper(){
        return  new tools.jackson.databind.ObjectMapper();
    }
}
