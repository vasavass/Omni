package org.example.jarvis.ai.dto;

public record ModelProfileMetadata(String modelId , String displayName,
                                   ModelRole role,ModelTier tier,
                                   double diskSizeGb , double requiredVramGb,double requiredRamGb ,
                                   String expectedSpeed , String description , HardwareStatus hardwareStatus,
                                   boolean installed) {
    public ModelProfileMetadata withRuntimeState(HardwareStatus newStatus, boolean isInstalled) {
        return new ModelProfileMetadata(
                this.modelId,
                this.displayName,
                this.role,
                this.tier,
                this.diskSizeGb,
                this.requiredVramGb,
                this.requiredRamGb,
                this.expectedSpeed,
                this.description,
                newStatus,
                isInstalled
        );
    }
}
