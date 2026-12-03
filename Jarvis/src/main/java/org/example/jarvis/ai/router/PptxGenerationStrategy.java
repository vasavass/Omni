package org.example.jarvis.ai.router;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.xslf.usermodel.XSLFSlide;
import org.apache.poi.xslf.usermodel.XSLFTextBox;
import org.apache.poi.xslf.usermodel.XSLFTextParagraph;
import org.apache.poi.xslf.usermodel.XSLFTextRun;
import org.example.jarvis.ai.LlmService;
import org.example.jarvis.ai.ModelRegistryService;
import org.example.jarvis.ai.dto.LlmMessage;
import org.example.jarvis.ai.dto.ModelRole;
import org.example.jarvis.ai.dto.ToolResult;
import org.springframework.stereotype.Service;

import java.awt.*;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.List;

@Service
@Slf4j
@RequiredArgsConstructor
public class PptxGenerationStrategy implements ActionProvider {
    private final LlmService llmService;
    private final ModelRegistryService modelRegistryService;

    @Override
    public boolean supports(String action) {
        return "GENERATE_PPTX".equals(action);
    }

    @Override
    public ToolResult execute(String action, String provider, String query, String clipboard) {
        if (query == null || query.isBlank()) {
            return ToolResult.fail("Query parameter is required for action " + action);
        }

        log.info("Generating PPTX. Topic: {}", query);
        org.apache.poi.xslf.usermodel.XMLSlideShow ppt = null;

        try {
            String promptText = "Create a detailed presentation about: " + query + ".\n" +
                    "CRITICAL RULE: You MUST separate the content of each slide EXACTLY with the delimiter '---SLIDE---'.\n" +
                    "Do NOT use markdown. Do not use asterisks (**). Do not write 'Slide 1:'.\n" +
                    "Follow this exact template:\n" +
                    "---SLIDE---\n" +
                    "Title of the first slide\n" +
                    "Content of the first slide...\n" +
                    "---SLIDE---\n" +
                    "Title of the second slide\n" +
                    "Content of the second slide...";

            List<LlmMessage> messages = List.of(new LlmMessage("system", promptText));
            String documentText = llmService.askOllama(
                    messages,
                    modelRegistryService.getActiveModelForRole(ModelRole.REASONING)
            );

            if (documentText == null || documentText.isBlank()) {
                log.warn("LLM returned empty document.");
                return ToolResult.fail("LLM returned empty document.");
            }

            documentText = documentText
                    .replaceAll("(?s)<think>.*?</think>", "")
                    .trim();

            File file = new File("jarvis_report.pptx");
            ppt = new org.apache.poi.xslf.usermodel.XMLSlideShow();

            String[] slides = documentText.split("---SLIDE---");

            for (String slideContent : slides) {
                if (slideContent.trim().isEmpty()) {
                    continue;
                }

                XSLFSlide slide = ppt.createSlide();
                XSLFTextBox shape = slide.createTextBox();
                shape.setAnchor(new Rectangle(50, 50, 640, 480));
                shape.clearText();

                String[] lines = slideContent.split("\\R");

                for (String line : lines) {
                    if (line.trim().isEmpty()) {
                        continue;
                    }

                    String cleanLine = line.replace("**", "").replace("*", "•");

                    XSLFTextParagraph paragraph = shape.addNewTextParagraph();
                    XSLFTextRun run = paragraph.addNewTextRun();

                    run.setFontFamily("Calibri");
                    run.setFontSize(18.0);
                    run.setText(cleanLine.trim());
                }
            }

            try (FileOutputStream out = new FileOutputStream(file)) {
                ppt.write(out);
            }

            log.info("PPTX saved: {}", file.getAbsolutePath());

            if (Desktop.isDesktopSupported()) {
                Desktop.getDesktop().open(file);
            }

            return ToolResult.ok("PPTX saved and opened: " + file.getAbsolutePath());

        } catch (Exception e) {
            log.error("PPTX generation failed", e);
            return ToolResult.fail("PPTX generation failed: " + e.getMessage());

        } finally {
            if (ppt != null) {
                try {
                    ppt.close();
                } catch (IOException e) {
                    log.warn("Failed to close PPTX document", e);
                }
            }
        }
    }

    @Override
    public String getActionName() {
        return "GENERATE_PPTX";
    }

    @Override
    public String getDescription() {
        return "To generate a presentation or slideshow: action=\"GENERATE_PPTX\", provider=\"WINDOWS\", query=\"topic\".";
    }
}
