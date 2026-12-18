package com.evodrive.api.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VehicleLegacyDto {
    private Long id;
    private String vin;
    private String terrainAdaptation;
    private String batteryBehaviour;
    private String maintenanceKnowledge;
    private LocalDateTime updateTimestamp;
}
