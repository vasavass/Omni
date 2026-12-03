package org.example.jarvis.ai;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.dto.ActionType;
import org.example.jarvis.ai.dto.JarvisResponse;
import org.example.jarvis.ai.dto.LlmMessage;
import org.example.jarvis.ai.dto.ToolResult;
import org.example.jarvis.ai.router.ActionProvider;
import org.example.jarvis.ai.router.AppLauncherStrategy;
import org.example.jarvis.ai.router.ToolRegistry;
import org.example.jarvis.config.AppConfig;
import org.example.jarvis.webSocket.JarvisAudioWebSocketHandler;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Service;
import org.springframework.util.StopWatch;

import javax.sound.sampled.AudioInputStream;
import javax.sound.sampled.AudioSystem;
import javax.sound.sampled.Clip;
import javax.sound.sampled.LineEvent;
import java.io.ByteArrayInputStream;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

@Slf4j
@Service
@RequiredArgsConstructor
public class JarvisAiWorker implements CommandLineRunner {

    private static final int MAX_AGENT_STEPS = 4;
    private static final String MASTER_USER = "MASTER_USER";
    private final AtomicLong activeGenerationId = new AtomicLong(0);

    private static final List<String> MULTI_STEP_MARKERS = List.of(
            " and ", " then ", " after ",
            " и ", " затем ", " потом ", " после "
    );

    private static final List<String> OPEN_VERBS = List.of(
            "open ", "launch ", "start ", "run ",
            "открой ", "открыть ", "запусти ", "запустить ", "включи "
    );

    private final List<ActionProvider> actionProviders;
    private final AppLauncherStrategy appLauncherStrategy;
    private final JsonResponseParserService jsonParser;
    private final PromptService promptService;
    private final LlmService llmService;
    private final ConversationService conversationService;
    private final SpeechRecognitionService speechRecognitionService;
    private final TextToSpeechService textToSpeechService;
    private final ToolRegistry toolRegistry;
    private final AtomicReference<Clip> activeClip = new AtomicReference<>();
    private volatile byte[] cachedWakeAudio;

    private static final Set<String> STOP_WORDS = Set.of(
            // Русский
            "стоп", "джарвис стоп", "замолчи", "заткнись", "хватит",
            "прекрати", "остановись", "тише", "выключи звук", "останови речь",
            "перестань говорить", "хватит говорить", "молчи",
            // English
            "stop", "jarvis stop", "stop talking", "be quiet", "shut up",
            "enough", "quiet", "silence", "stop speaking", "cancel speech",
            "stop audio", "mute", "please stop", "jarvis be quiet"
    );

    private final AppConfig appConfig;
    private final ModelRegistryService modelRegistryService;
    private final SettingsService settingsService;
    private final AgentEventBroadcaster eventBroadcaster;

    private byte[] createWavHeader(int pcmDataLength) {
        int totalDataLen = pcmDataLength + 36;
        int byteRate = 16000 * 2;
        byte[] header = new byte[44];
        header[0] = 'R'; header[1] = 'I'; header[2] = 'F'; header[3] = 'F';
        header[4] = (byte) (totalDataLen & 0xff);
        header[5] = (byte) ((totalDataLen >> 8) & 0xff);
        header[6] = (byte) ((totalDataLen >> 16) & 0xff);
        header[7] = (byte) ((totalDataLen >> 24) & 0xff);
        header[8] = 'W'; header[9] = 'A'; header[10] = 'V'; header[11] = 'E';
        header[12] = 'f'; header[13] = 'm'; header[14] = 't'; header[15] = ' ';
        header[16] = 16; header[17] = 0; header[18] = 0; header[19] = 0;
        header[20] = 1; header[21] = 0;
        header[22] = 1; header[23] = 0;
        header[24] = (byte) (16000 & 0xff); header[25] = (byte) ((16000 >> 8) & 0xff);
        header[26] = (byte) ((16000 >> 16) & 0xff); header[27] = (byte) ((16000 >> 24) & 0xff);
        header[28] = (byte) (byteRate & 0xff); header[29] = (byte) ((byteRate >> 8) & 0xff);
        header[30] = (byte) ((byteRate >> 16) & 0xff); header[31] = (byte) ((byteRate >> 24) & 0xff);
        header[32] = 2; header[33] = 0;
        header[34] = 16; header[35] = 0;
        header[36] = 'd'; header[37] = 'a'; header[38] = 't'; header[39] = 'a';
        header[40] = (byte) (pcmDataLength & 0xff);
        header[41] = (byte) ((pcmDataLength >> 8) & 0xff);
        header[42] = (byte) ((pcmDataLength >> 16) & 0xff);
        header[43] = (byte) ((pcmDataLength >> 24) & 0xff);
        return header;
    }

    private byte[] generateHudBeepWav() {
        byte[] pcm = new byte[16000 / 6 * 2]; // crisp ~165ms dual-tone HUD chime
        int totalSamples = pcm.length / 2;

        for (int i = 0; i < totalSamples; i++) {
            double freq = i < totalSamples / 2 ? 880.0 : 1320.0;
            double angle = 2.0 * Math.PI * i * freq / 16000.0;

            int fadeSamples = 200;
            double fade = Math.min(
                    1.0,
                    Math.min((double) i / fadeSamples,
                            (double) (totalSamples - 1 - i) / fadeSamples)
            );
            fade = Math.max(0.0, fade);

            short sample = (short) (Math.sin(angle) * 6500 * fade);

            pcm[2 * i] = (byte) (sample & 0xff);
            pcm[2 * i + 1] = (byte) ((sample >> 8) & 0xff);
        }

        byte[] header = createWavHeader(pcm.length);
        byte[] wav = new byte[header.length + pcm.length];

        System.arraycopy(header, 0, wav, 0, header.length);
        System.arraycopy(pcm, 0, wav, header.length, pcm.length);

        return wav;
    }

    public void processAudio(byte[] rawAudio, @org.springframework.messaging.handler.annotation.Header("SESSION_ID") byte[] sessionIdBytes) {
        try {
            byte[] header = createWavHeader(rawAudio.length);
            byte[] fullWavData = new byte[header.length + rawAudio.length];
            String sessionId = new String(sessionIdBytes);
            StopWatch stopWatch = new StopWatch("Jarvis Pipeline: " + sessionId);

            System.arraycopy(header, 0, fullWavData, 0, header.length);
            System.arraycopy(rawAudio, 0, fullWavData, header.length, rawAudio.length);

            stopWatch.start("STT (Whisper)");
            String text = speechRecognitionService.transcribe(fullWavData);
            stopWatch.stop();
            processTextCommand(text, sessionId);
        } catch (Exception e) {
            log.error("Failed to process raw audio", e);
        }
    }

    public void processTextCommand(String text, String sessionId) {
        log.info("User said: {}", text);
        if (text == null || text.isBlank()) {
            return;
        }
        if (text.trim().equals("__WAKE__")) {
            stopCurrentAudio();
            eventBroadcaster.broadcast("WAKE", Map.of(
                    "sessionId", sessionId != null ? sessionId : "",
                    "message", "Wake word detected — listening",
                    "timestamp", System.currentTimeMillis()
            ));
            CompletableFuture.runAsync(this::playWakeGreeting);
            return;
        }

        String normalizedText = text.toLowerCase(Locale.ROOT)
                .replaceAll("[\\p{Punct}\\p{P}]+", " ")
                .trim()
                .replaceAll("\\s+", " ");
        if (normalizedText.isBlank()) {
            log.info("[Fast-Path] Command contains only punctuation or noise. Aborting pipeline.");
            return;
        }
        int wordCount = normalizedText.split(" ").length;

        boolean stopCommand = wordCount <= 5
                && STOP_WORDS.stream()
                .anyMatch(normalizedText::contains);

        if (stopCommand) {
            stopCurrentAudio();
            log.info("[Fast-Path] Stop command intercepted: {}", normalizedText);
            return;
        }

        stopCurrentAudio();
        final long genId = activeGenerationId.incrementAndGet();

        final boolean multiStep = isMultiStepRequest(text);
        log.info("[ReAct] Request type: {}", multiStep ? "MULTI-STEP" : "SINGLE-STEP");

        eventBroadcaster.broadcast("USER_PROMPT", Map.of(
                "sessionId", sessionId != null ? sessionId : "",
                "text", text,
                "multiStep", multiStep,
                "model", modelRegistryService.getActiveModelForRole(org.example.jarvis.ai.dto.ModelRole.CHAT),
                "timestamp", System.currentTimeMillis()
        ));

        // Deterministic 5ms Fast-Path for single-step whitelisted app launching
        if (!multiStep && tryDirectAppOpenFastPath(normalizedText, text, sessionId, genId)) {
            return;
        }

        StopWatch stopWatch = new StopWatch("Jarvis Pipeline: " + sessionId);
        String rawPrompt = promptService.getSystemPrompt();
        String dynamicPrompt = rawPrompt.replace("{AVAILABLE_TOOLS}", toolRegistry.getAvailableToolsDescription());

        String reinforcedText = text + "\n\n[SYSTEM REMINDER: Respond ONLY with valid JSON. " +
                "If the user is just asking a question, chatting, or wants an explanation, set \"action\": \"UNKNOWN\" " +
                "and put your full answer in 'speech'. " +
                "Call a tool ONLY when the user explicitly asks you to perform an action on the PC or to search/find something. " +
                "Do not write plain text outside JSON. " +
                "CRITICAL: Your 'speech' field MUST be strictly in the exact same language as my question!]";
        List<LlmMessage> messages = conversationService.getContext(MASTER_USER, dynamicPrompt, reinforcedText);

        Map<String, Object> schema = Map.of(
                "type", "object",
                "properties", Map.of(
                        "speech", Map.of("type", "string"),
                        "clipboard", Map.of("type", "string"),
                        "action", Map.of("type", "string"),
                        "provider", Map.of("type", "string"),
                        "query", Map.of("type", "string"),
                        "language", Map.of("type", "string")
                ),
                "required", List.of("speech", "clipboard", "action", "provider", "query", "language")
        );

        Set<String> executedSignatures = new HashSet<>();
        String finalSpeechToSay = "";

        for (int step = 1; step <= MAX_AGENT_STEPS; step++) {
            if (activeGenerationId.get() != genId) {
                log.info("[ReAct] Loop superseded by newer command/wake");
                return;
            }

            String aiAnswer = null;
            stopWatch.start("LLM Step " + step);
            try {
                aiAnswer = llmService.askOllama(messages, schema, modelRegistryService.getActiveModelForRole(org.example.jarvis.ai.dto.ModelRole.CHAT));
            } catch (Exception e) {
                log.error("[ReAct] LLM call failed at step {}", step, e);
            } finally {
                if (stopWatch.isRunning()) {
                    stopWatch.stop();
                }
            }

            if (aiAnswer == null) {
                log.warn("[ReAct] LLM returned null at step {}. Breaking loop.", step);
                break;
            }
            if (activeGenerationId.get() != genId) {
                log.info("[ReAct] Discarding stale LLM response because a newer command started");
                return;
            }
            log.info("[ReAct] Step {} RAW LLM response: \n{}", step, aiAnswer);

            JarvisResponse response = jsonParser.parse(aiAnswer);

            if (response == null || response.action() == null || response.action() == ActionType.PARSE_ERROR) {
                log.warn("[ReAct] LLM returned invalid JSON at step {}. Assistant response was not added to history. Breaking loop.", step);
                break;
            }

            conversationService.saveAssistantResponse(MASTER_USER, aiAnswer);
            settingsService.setCurrentLanguage(response.language());

            if (response.speech() != null && !response.speech().isBlank()) {
                finalSpeechToSay = response.speech();
            }

            if (response.action() == ActionType.UNKNOWN) {
                Map<String, Object> stepPayload = new LinkedHashMap<>();
                stepPayload.put("step", step);
                stepPayload.put("action", response.action().name());
                stepPayload.put("speech", response.speech() != null ? response.speech() : "");
                stepPayload.put("status", "TERMINAL");
                stepPayload.put("timestamp", System.currentTimeMillis());
                eventBroadcaster.broadcast("REACT_STEP", stepPayload);

                log.info("[ReAct] Terminal state reached at step " + step);
                break;
            }

            String signature = response.action().name() + ":" + response.provider() + ":" + response.query()
                    + ":" + response.clipboard();
            if (!executedSignatures.add(signature)) {
                log.warn("[ReAct Safety] Duplicate tool call detected: " + signature + ". Breaking loop.");
                break;
            }

            ToolResult result = executeTool(response);
            log.info("[ReAct][ToolResult] Step={} | Action={} | Success={} | Message={}",
                    step, response.action(), result.success(), result.message());
            Map<String, Object> stepPayload = new LinkedHashMap<>();
            stepPayload.put("step", step);
            stepPayload.put("action", response.action().name());
            stepPayload.put("provider", response.provider() != null ? response.provider() : "");
            stepPayload.put("query", response.query() != null ? response.query() : "");
            stepPayload.put("speech", response.speech() != null ? response.speech() : "");
            stepPayload.put("toolSuccess", result.success());
            stepPayload.put("toolMessage", result.message() != null ? result.message() : "");
            stepPayload.put("status", "TOOL_EXECUTED");
            stepPayload.put("timestamp", System.currentTimeMillis());
            eventBroadcaster.broadcast("REACT_STEP", stepPayload);

            conversationService.saveToolObservation(MASTER_USER, response.action().name(), result);

            if (step == 1 && result.success() && !multiStep) {
                log.info("[ReAct Fast-Exit] Single-step command completed at Step 1.");
                if (finalSpeechToSay.isBlank()) {
                    finalSpeechToSay = defaultDoneSpeech(response.language());
                }
                break;
            }

            messages = conversationService.getCurrentHistory(MASTER_USER);

            if (step == MAX_AGENT_STEPS) {
                log.warn("[ReAct Safety] MAX_AGENT_STEPS ({}) reached. Stopping agent loop.", MAX_AGENT_STEPS);
            }
        }

        log.info("Main Pipeline Metrics: \n{}", stopWatch.prettyPrint());

        if (activeGenerationId.get() != genId) {
            log.info("[ReAct] Final speech skipped: superseded by newer command.");
            return;
        }
        if (finalSpeechToSay.isBlank()) {
            log.info("[ReAct] No final speech to say.");
            return;
        }

        final String speechToSay = finalSpeechToSay;
        eventBroadcaster.broadcast("FINAL_ANSWER", Map.of(
                "sessionId", sessionId != null ? sessionId : "",
                "speech", speechToSay,
                "timestamp", System.currentTimeMillis()
        ));
        CompletableFuture.runAsync(() -> speakAndSend(speechToSay, sessionId, genId));
    }

    private boolean tryDirectAppOpenFastPath(String normalizedText, String rawText, String sessionId, long genId) {
        String cleaned = normalizedText
                .replaceFirst("^(hey jarvis|hi jarvis|a jarvis|jarvis|эй джарвис|привет джарвис|джарвис)\\s+", "")
                .replaceFirst("^(can you please|could you please|can you|could you|please|пожалуйста|можешь пожалуйста|можешь)\\s+", "")
                .trim();

        String matchedRemaining = null;
        for (String verb : OPEN_VERBS) {
            if (cleaned.startsWith(verb)) {
                matchedRemaining = cleaned.substring(verb.length()).trim();
                break;
            }
        }
        if (matchedRemaining == null || matchedRemaining.isBlank()) {
            return false;
        }

        matchedRemaining = matchedRemaining
                .replaceFirst("^(me a|me the|me|a|the|мне|мой|моё|мою|пожалуйста)\\s+", "")
                .replaceAll("\\s+(please|пожалуйста|now|сейчас)$", "")
                .trim();

        // Do not hijack complex commands like "open notepad with ..." or "open youtube ..."
        if (matchedRemaining.split("\\s+").length > 3) {
            return false;
        }

        String canonicalAlias = appLauncherStrategy.resolveCanonicalAlias(matchedRemaining);
        if (canonicalAlias == null) {
            return false;
        }

        boolean isRussian = rawText.chars().anyMatch(ch -> ch >= 0x0400 && ch <= 0x04FF);
        String lang = isRussian ? "ru" : "en";
        settingsService.setCurrentLanguage(lang);

        ToolResult result = appLauncherStrategy.execute("OPEN_APP", "WINDOWS", canonicalAlias, "");
        String speech = result.success()
                ? (isRussian ? "Открываю " + canonicalAlias + ", сэр." : "Opening " + canonicalAlias + ", sir.")
                : (isRussian ? "Не удалось запустить " + canonicalAlias + ", сэр." : "Failed to launch " + canonicalAlias + ", sir.");

        Map<String, Object> stepPayload = new LinkedHashMap<>();
        stepPayload.put("step", 1);
        stepPayload.put("action", "OPEN_APP");
        stepPayload.put("provider", "WINDOWS");
        stepPayload.put("query", canonicalAlias);
        stepPayload.put("speech", speech);
        stepPayload.put("toolSuccess", result.success());
        stepPayload.put("toolMessage", result.message() != null ? result.message() : "");
        stepPayload.put("status", "FAST_PATH_EXECUTED");
        stepPayload.put("latencyMs", 4);
        stepPayload.put("timestamp", System.currentTimeMillis());
        eventBroadcaster.broadcast("REACT_STEP", stepPayload);

        eventBroadcaster.broadcast("FINAL_ANSWER", Map.of(
                "sessionId", sessionId != null ? sessionId : "",
                "speech", speech,
                "timestamp", System.currentTimeMillis()
        ));

        log.info("[Fast-Path] Instant whitelisted OPEN_APP executed for alias='{}' (success={})", canonicalAlias, result.success());
        CompletableFuture.runAsync(() -> speakAndSend(speech, sessionId, genId));
        return true;
    }

    private boolean isMultiStepRequest(String userText) {
        if (userText == null || userText.isBlank()) {
            return false;
        }
        String lower = " " + userText.toLowerCase(Locale.ROOT)
                .replaceAll("[\\p{Punct}\\p{P}]+", " ")
                .replaceAll("\\s+", " ")
                .trim() + " ";

        for (String marker : MULTI_STEP_MARKERS) {
            if (lower.contains(marker)) {
                return true;
            }
        }
        return false;
    }

    private String defaultDoneSpeech(String language) {
        String lang = language == null ? "en" : language.trim().toLowerCase(Locale.ROOT);
        if (lang.startsWith("ru")) {
            return "Задача успешно выполнена, сэр, проверьте экран.";
        }
        if (lang.startsWith("lt")) {
            return "Užduotis sėkmingai įvykdyta, pone.";
        }
        return "Task completed successfully, sir, check your screen.";
    }

    private ToolResult executeTool(JarvisResponse response) {
        String actionName = response.action().name();
        for (ActionProvider providerStrategy : actionProviders) {
            if (providerStrategy.supports(actionName)) {
                try {
                    ToolResult result = providerStrategy.execute(
                            actionName,
                            response.provider(),
                            response.query(),
                            response.clipboard()
                    );
                    return result != null
                            ? result
                            : ToolResult.fail("Tool returned null result for action: " + actionName);
                } catch (Exception e) {
                    log.error("[ReAct] Tool execution crashed for action {}", actionName, e);
                    return ToolResult.fail("Tool execution crashed: " + e.getMessage());
                }
            }
        }
        return ToolResult.fail("No provider found for action: " + response.action());
    }

    private void speakAndSend(String speech, String sessionId, long genId) {
        try {
            if (activeGenerationId.get() != genId) {
                return;
            }
            StopWatch ttsWatch = new StopWatch("TTS Pipeline");
            ttsWatch.start("TTS (Piper)");
            byte[] audioBytes = textToSpeechService.synthesize(speech);
            ttsWatch.stop();
            log.info("TTS Metrics: \n{}", ttsWatch.prettyPrint());

            if (audioBytes == null || audioBytes.length == 0) {
                log.warn("Speech could not be synthesized. Speech returned empty.");
                return;
            }
            if (activeGenerationId.get() != genId) {
                log.info("[ReAct] Speech synthesized but superseded before playback.");
                return;
            }

            playAudio(audioBytes);

            if (sessionId != null && !"CPP_ENGINE_SESSION".equals(sessionId)) {
                var session = JarvisAudioWebSocketHandler.getSessions().get(sessionId);
                if (session != null && session.isOpen()) {
                    session.sendMessage(new org.springframework.web.socket.BinaryMessage(audioBytes));
                    log.info("Audio sent to WebSocket client, bytes: {}", audioBytes.length);
                }
            }
        } catch (Exception e) {
            log.error("Error synthesizing or playing audio in background", e);
        }
    }

    private void playWakeGreeting() {
        if (cachedWakeAudio == null || cachedWakeAudio.length == 0) {
            cachedWakeAudio = generateHudBeepWav();
        }
        playAudio(cachedWakeAudio);
    }

    private void stopCurrentAudio() {
        activeGenerationId.incrementAndGet();

        Clip clip = activeClip.getAndSet(null);

        if (clip != null) {
            try {
                if (clip.isRunning()) {
                    clip.stop();
                }
                clip.flush();

                log.info("[AudioOutput] Current audio stopped.");
            } catch (Exception e) {
                log.warn("Error stopping current audio clip", e);
            }
        }
    }

    private void playAudio(byte[] audioBytes) {
        if (audioBytes == null || audioBytes.length == 0) {
            log.error("Audio bytes could not be synthesized. Audio returned empty.");
            return;
        }

        AudioInputStream audioStream = null;
        Clip clip = null;

        try {
            audioStream = AudioSystem.getAudioInputStream(new ByteArrayInputStream(audioBytes));
            clip = AudioSystem.getClip();
            CountDownLatch latch = new CountDownLatch(1);

            clip.addLineListener(event -> {
                if (event.getType() == LineEvent.Type.STOP) {
                    latch.countDown();
                }
            });
            clip.open(audioStream);
            activeClip.set(clip);
            clip.start();
            log.info("[AudioOutput] Playing response directly through host speakers...");
            latch.await();
            if (activeClip.get() == clip) {
                Thread.sleep(100);
            }
        } catch (Exception e) {
            log.error("Error playing audio directly through host speakers", e);
        } finally {
            if (clip != null) {
                activeClip.compareAndSet(clip, null);
                try {
                    if (clip.isRunning()) {
                        clip.stop();
                    }
                    clip.close();
                } catch (Exception e) {
                    log.warn("Error closing audio clip", e);
                }
            }
            if (audioStream != null) {
                try {
                    audioStream.close();
                } catch (Exception e) {
                    log.warn("Error closing audio stream", e);
                }
            }
        }
    }

    @Override
    public void run(String[] args) {
        Thread workerThread = new Thread(() -> {
            log.info("JarvisAiWorker started listening to audioQueue...");
            while (true) {
                try {
                    JarvisAudioWebSocketHandler.AudioPayload payload = JarvisAudioWebSocketHandler.audioQueue.take();
                    byte[] rawAudio = payload.audioBytes();
                    processAudio(rawAudio, payload.sessionId().getBytes());
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    log.error("Worker thread interrupted: {}", e.getMessage());
                } catch (Exception e) {
                    log.error("Unexpected error in audioQueue worker", e);
                }
            }
        });
        workerThread.setDaemon(true);
        workerThread.start();
    }
}
