package org.example.jarvis.ai.router;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.example.jarvis.ai.LlmService;
import org.example.jarvis.ai.ModelRegistryService;
import org.example.jarvis.ai.dto.LlmMessage;
import org.example.jarvis.ai.dto.ModelRole;
import org.example.jarvis.ai.dto.ToolResult;
import org.springframework.stereotype.Component;

import java.awt.Desktop;
import java.io.File;
import java.io.FileOutputStream;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class DocxGenerationStrategy implements ActionProvider {
    @Override
    public String getActionName() {
        return "GENERATE_DOC";
    }

    @Override
    public String getDescription() {
        return "To write an essay, document, or report : action=\"GENERATE_DOC\", provider=\"WINDOWS\", query=\"topic of the document\".";
    }

    private final LlmService llmService;
    private final ModelRegistryService modelRegistryService;

    @Override
    public boolean supports(String action) {
        return "GENERATE_DOC".equals(action);
    }

    @Override
    public ToolResult execute(String action, String provider, String query, String clipboard) {
        if (query == null || query.isBlank()) {
            return ToolResult.fail("Query parameter is required for action " + action);
        }

        log.info("Generating DOCX. Topic: {}", query);
        try {
            List<LlmMessage> messages = List.of(new LlmMessage("system", "Write a detailed professional document about: " + query));

            String documentText = llmService.askOllama(messages, modelRegistryService.getActiveModelForRole(ModelRole.REASONING));

            if (documentText == null || documentText.isBlank()) {
                log.warn("LLM returned empty document.");
                return ToolResult.fail("LLM returned empty document for topic: " + query);
            }

            documentText = documentText.replaceAll("(?s)<think>.*?</think>", "").trim();

            File file = new File("jarvis_report.docx");

            try (XWPFDocument document = new XWPFDocument(); FileOutputStream out = new FileOutputStream(file)) {
                String[] lines = documentText.split("\\R");

                for (String line : lines) {
                    if (!line.trim().isEmpty()) {
                        processLine(document, line.trim());
                    }
                }

                document.write(out);
            }

            log.info("DOCX saved: {}", file.getAbsolutePath());

            if (Desktop.isDesktopSupported()) {
                Desktop.getDesktop().open(file);
            }
            return ToolResult.ok("DOCX saved and opened: " + file.getAbsolutePath());

        } catch (Exception e) {
            log.error("Failed to generate DOCX", e);
            return ToolResult.fail("Failed to generate DOCX: " + e.getMessage());
        }
    }

    private void processLine(XWPFDocument document, String line) {
        if (line.startsWith("# ")) {
            XWPFParagraph paragraph = document.createParagraph();
            XWPFRun run = paragraph.createRun();
            run.setBold(true);
            run.setFontFamily("Calibri");
            run.setFontSize(17);
            run.setText(line.substring(2));
        } else if (line.startsWith("## ")) {
            XWPFParagraph paragraph = document.createParagraph();
            XWPFRun run = paragraph.createRun();
            run.setBold(true);
            run.setFontFamily("Calibri");
            run.setFontSize(14);
            run.setText(line.substring(3));
        } else if (line.startsWith("### ")) {
            XWPFParagraph paragraph = document.createParagraph();
            XWPFRun run = paragraph.createRun();
            run.setBold(true);
            run.setFontSize(13);
            run.setFontFamily("Calibri");
            run.setText(line.substring(4));
        } else if (line.startsWith("* ") || line.startsWith("- ")) {
            XWPFParagraph paragraph = document.createParagraph();
            paragraph.setIndentationLeft(400);
            parseAndAddText(paragraph, "• " + line.substring(2));
        } else {
            XWPFParagraph paragraph = document.createParagraph();
            parseAndAddText(paragraph, line);
        }
    }

    private void parseAndAddText(XWPFParagraph paragraph, String text) {
        String[] parts = text.split("\\*\\*");
        boolean isBold = false;
        for (String part : parts) {
            XWPFRun run = paragraph.createRun();
            run.setFontFamily("Calibri");
            run.setFontSize(12);
            run.setText(part);
            run.setBold(isBold);
            isBold = !isBold;
        }
    }
}
