package org.example.jarvis.webSocket;




import org.springframework.stereotype.Component;
import org.springframework.web.socket.BinaryMessage;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.BinaryWebSocketHandler;

import java.io.IOException;
import java.nio.ByteBuffer;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;


@Component
public class JarvisAudioWebSocketHandler extends BinaryWebSocketHandler {

    public static final java.util.concurrent.BlockingQueue<AudioPayload> audioQueue = new java.util.concurrent.LinkedBlockingQueue<>();

    public record AudioPayload(String sessionId, byte[] audioBytes) {}

    private static final Map<String, WebSocketSession> sessions =
            new ConcurrentHashMap<>();






    public static Map<String, WebSocketSession> getSessions() {
        return sessions;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        sessions.put(session.getId(), session);
        System.out.println("New sensory connection established. Session ID: " + session.getId());
    }



    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
        sessions.remove(session.getId());
        System.out.println("Connection closed. Session removed: " + session.getId());
    }



    @Override
    public void handleBinaryMessage(WebSocketSession session, BinaryMessage message) throws IOException {
        ByteBuffer byteBuffer = message.getPayload();
        byte[] audioBytes;
        if (byteBuffer.hasArray()) {
            audioBytes = byteBuffer.array();
        } else {
            audioBytes = new byte[byteBuffer.remaining()];
            byteBuffer.get(audioBytes);
        }
        try{
            audioQueue.put(new AudioPayload(session.getId(), audioBytes));
        }
        catch (InterruptedException e){
            Thread.currentThread().interrupt();
            System.err.println("Failed to enqueue audio bytes: " + e.getMessage());
        }


        System.out.println("Audio chunk added to in-memory queue");
    }
}