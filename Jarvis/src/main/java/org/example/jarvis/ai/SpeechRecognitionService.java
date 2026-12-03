package org.example.jarvis.ai;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@Slf4j
@Service
@RequiredArgsConstructor
public class SpeechRecognitionService {
    private final SettingsService settingsService;

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;



    public String transcribe(byte[] fullWavData) {
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);


            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();



            ByteArrayResource resource = new ByteArrayResource(fullWavData) {
                @Override
                public String getFilename() {
                    return "audio.wav";
                }
            };
            body.add("file", resource);

            HttpEntity<MultiValueMap<String, Object>> request = new HttpEntity<>(body, headers);
            ResponseEntity<String> response = this.restTemplate.postForEntity(
                    "http://localhost:5000/transcribe",
                    request,
                    String.class
            );

            JsonNode jsonNode = objectMapper.readTree(response.getBody());
            return jsonNode.get("text").asText();
        } catch (Exception e) {
            log.error("Failed to transcribe audio via Groq", e);
            return "";
        }
    }
}