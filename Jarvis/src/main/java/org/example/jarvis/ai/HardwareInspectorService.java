package org.example.jarvis.ai;

import jakarta.annotation.PostConstruct;
import lombok.Getter;
import lombok.extern.slf4j.Slf4j;
import org.example.jarvis.ai.dto.HardwareStatus;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.lang.management.ManagementFactory;
import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@Service
public class HardwareInspectorService {

    @Getter
    private double totalRamGb = 16.0;

    @Getter
    private double totalVramGb = 8.0;

    @Getter
    private String gpuName = "AMD Radeon RX 7600S";

    @Getter
    private String cpuName = System.getenv("PROCESSOR_IDENTIFIER") != null
            ? System.getenv("PROCESSOR_IDENTIFIER") : "x64 Processor";

    @Getter
    private int cpuThreads = Runtime.getRuntime().availableProcessors();

    @PostConstruct
    public void init() {
        detectSystemRam();
        detectCpuName();
        detectGpuAndVram();
        log.info("[HardwareInspector] Detected Hardware: CPU='{}' ({} threads), GPU='{}' ({} GB VRAM), Total System RAM={} GB",
                cpuName, cpuThreads, gpuName, totalVramGb, totalRamGb);
    }

    private void detectCpuName() {
        String os = System.getProperty("os.name", "").toLowerCase();
        if (!os.contains("win")) {
            return;
        }
        try {
            String psCommand = "(Get-CimInstance Win32_Processor | Select-Object -First 1).Name";
            Process process = new ProcessBuilder("powershell.exe", "-NoProfile", "-Command", psCommand)
                    .redirectErrorStream(true)
                    .start();
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream()))) {
                String line = reader.readLine();
                if (line != null && !line.trim().isBlank()) {
                    this.cpuName = line.trim();
                }
            }
            process.waitFor();
        } catch (Exception ignored) {
        }
    }

    private void detectSystemRam() {
        try {
            com.sun.management.OperatingSystemMXBean osBean =
                    (com.sun.management.OperatingSystemMXBean) ManagementFactory.getOperatingSystemMXBean();
            long totalMemBytes = osBean.getTotalMemorySize();
            if (totalMemBytes > 0) {
                this.totalRamGb = Math.round((totalMemBytes / (1024.0 * 1024.0 * 1024.0)) * 10.0) / 10.0;
            }
        } catch (Exception e) {
            log.warn("[HardwareInspector] Failed to read OperatingSystemMXBean RAM, using default 16.0 GB: {}", e.getMessage());
            this.totalRamGb = 16.0;
        }
    }

    private void detectGpuAndVram() {
        String os = System.getProperty("os.name", "").toLowerCase();
        if (!os.contains("win")) {
            return;
        }

        try {
            String psCommand = "Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*' | " +
                    "ForEach-Object { [string]::Format('{0}|{1}', $_.DriverDesc, $_.'HardwareInformation.qwMemorySize') }";

            Process process = new ProcessBuilder("powershell.exe", "-NoProfile", "-Command", psCommand)
                    .redirectErrorStream(true)
                    .start();

            String bestGpu = null;
            long maxVramBytes = 0;

            try (BufferedReader reader = new BufferedReader(new InputStreamReader(process.getInputStream()))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    line = line.trim();
                    if (!line.contains("|")) {
                        continue;
                    }
                    String[] parts = line.split("\\|", 2);
                    String desc = parts[0].trim();
                    String sizeStr = parts.length > 1 ? parts[1].trim() : "0";

                    long vramBytes = 0;
                    try {
                        vramBytes = Long.parseLong(sizeStr);
                    } catch (NumberFormatException ignored) {}

                    if (vramBytes > maxVramBytes && !desc.isBlank()) {
                        maxVramBytes = vramBytes;
                        bestGpu = desc;
                    }
                }
            }

            process.waitFor();

            if (bestGpu != null && maxVramBytes > 0) {
                this.gpuName = bestGpu;
                this.totalVramGb = Math.round((maxVramBytes / (1024.0 * 1024.0 * 1024.0)) * 10.0) / 10.0;
            }
        } catch (Exception e) {
            log.warn("[HardwareInspector] PowerShell GPU detection failed, using fallback AMD Radeon RX 7600S (8.0 GB): {}", e.getMessage());
            this.gpuName = "AMD Radeon RX 7600S";
            this.totalVramGb = 8.0;
        }
    }

    public double getFreeSystemRamGb() {
        try {
            com.sun.management.OperatingSystemMXBean osBean =
                    (com.sun.management.OperatingSystemMXBean) ManagementFactory.getOperatingSystemMXBean();
            return Math.round((osBean.getFreeMemorySize() / (1024.0 * 1024.0 * 1024.0)) * 10.0) / 10.0;
        } catch (Exception e) {
            return 8.0;
        }
    }

    public Map<String, Object> getHardwareSummary() {
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("gpuName", gpuName);
        summary.put("totalVramGb", totalVramGb);
        summary.put("totalRamGb", totalRamGb);
        summary.put("freeRamGb", getFreeSystemRamGb());
        summary.put("cpuName", cpuName);
        summary.put("cpuThreads", cpuThreads);
        return summary;
    }

    public HardwareStatus evaluateCompatibility(double requiredVramGb, double requiredRamGb) {
        // Cloud models consume 0 VRAM and 0 RAM on local host
        if (requiredVramGb == 0.0 && requiredRamGb == 0.0) {
            return HardwareStatus.GREEN_OPTIMAL;
        }

        double usableVram = Math.max(0.0, totalVramGb - 1.2); // ~1.2 GB reserved for OS DWM / Display
        double vramSpilloverGb = Math.max(0.0, requiredVramGb - usableVram);

        if (vramSpilloverGb == 0.0) {
            return HardwareStatus.GREEN_OPTIMAL;
        }

        double totalRamReq = requiredRamGb + vramSpilloverGb;
        double usableRam = Math.max(0.0, totalRamGb - 4.0); // ~4.0 GB for OS + IDE + JVM

        if (totalRamReq <= usableRam * 0.7) {
            return HardwareStatus.YELLOW_HYBRID;
        } else if (totalRamReq <= usableRam) {
            return HardwareStatus.ORANGE_EXPERIMENTAL;
        } else {
            return HardwareStatus.RED_UNSUPPORTED;
        }
    }
}
