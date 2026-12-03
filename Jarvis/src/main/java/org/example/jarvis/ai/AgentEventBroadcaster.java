package org.example.jarvis.ai;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

@Slf4j
@Service
public class AgentEventBroadcaster {

    private final CopyOnWriteArrayList<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    public SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(0L);
        emitters.add(emitter);

        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> {
            emitters.remove(emitter);
            emitter.complete();
        });
        emitter.onError(ex -> emitters.remove(emitter));

        try {
            emitter.send(SseEmitter.event()
                    .name("CONNECTED")
                    .data(Map.of(
                            "status", "connected",
                            "timestamp", System.currentTimeMillis()
                    )));
        } catch (Exception e) {
            emitters.remove(emitter);
            log.debug("[SSE] Failed to send initial CONNECTED event: {}", e.getMessage());
        }

        return emitter;
    }

    public void broadcast(String eventType, Map<String, Object> payload) {
        Map<String, Object> safePayload = payload != null ? payload : Map.of();

        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event()
                        .name(eventType)
                        .data(safePayload));
            } catch (Exception e) {
                emitters.remove(emitter);
                log.debug("[SSE] Removed dead emitter during '{}' broadcast: {}", eventType, e.getMessage());
            }
        }
    }
}