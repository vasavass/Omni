package org.example.jarvis.ai;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class SettingsService {

    private volatile String currentLanguage = "en";

    public String getCurrentLanguage() {
        return currentLanguage;
    }

    public void setCurrentLanguage(String lang) {
        if (lang == null || lang.trim().isEmpty()) {
            this.currentLanguage = "en";
            return;
        }

        lang = lang.trim().toLowerCase();

        if (lang.length() > 2) {
            lang = lang.substring(0, 2);
        }

        this.currentLanguage = lang;
    }
}