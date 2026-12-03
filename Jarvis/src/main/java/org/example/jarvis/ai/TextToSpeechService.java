package org.example.jarvis.ai;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

@Slf4j
@Service
@RequiredArgsConstructor
public class TextToSpeechService {
    private final SettingsService settingsService;



    private final RestTemplate restTemplate;

    public byte[] synthesize(String speech) {
        try {

            String sSpeech = speech.replace("...", ".")
                    .replace("..", ".")
                    .replace("—", "-")
                    .replace("–", "-")
                    .replace("'", "")
                    .replace("\"", "")
                    .trim();

            java.util.Map<String, String> body = new java.util.HashMap<>();
            body.put("text", sSpeech );
            body.put("language", settingsService.getCurrentLanguage());

            log.info("Requesting TTS -> Lang: '{}', Text: '{}'", settingsService.getCurrentLanguage(), sSpeech);
            HttpHeaders headers2 = new HttpHeaders();
            headers2.setContentType(org.springframework.http.MediaType.APPLICATION_JSON);

            org.springframework.http.HttpEntity<java.util.Map<String, String>> entity = new org.springframework.http.HttpEntity<>(body, headers2);
            org.springframework.http.ResponseEntity<byte[]> response = restTemplate.postForEntity(
                    "http://localhost:5000/tts",
                    entity,
                    byte[].class
            );

            byte[] body1 = response.getBody();
            return body1 != null ? body1 : new byte[0];
        } catch (Exception e) {
            log.error("Failed to synthesize speech", e);
            return new byte[0];
        }
    }
}