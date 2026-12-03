package org.example.jarvis.config;

import lombok.RequiredArgsConstructor;
import org.example.jarvis.webSocket.JarvisAudioWebSocketHandler;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.context.annotation.Bean;
import org.springframework.web.socket.server.standard.ServletServerContainerFactoryBean;

@RequiredArgsConstructor
@Configuration
@EnableWebSocket
public  class WebSocketConfig implements WebSocketConfigurer {

    private final JarvisAudioWebSocketHandler audioHandler;



    @Override
    public void  registerWebSocketHandlers(WebSocketHandlerRegistry registry){
        registry.addHandler(audioHandler , "/jarvis/audio-stream").setAllowedOrigins("*");
    }
    @Bean
    public ServletServerContainerFactoryBean createWebSocketContainer() {
        ServletServerContainerFactoryBean container = new ServletServerContainerFactoryBean();
        container.setMaxBinaryMessageBufferSize(1024 * 1024);
        container.setMaxTextMessageBufferSize(1024 * 1024);
        return container;
    }
}
