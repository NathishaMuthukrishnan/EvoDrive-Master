package com.evodrive.api.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AutoDnaDto {
    private String vin;
    private Double overallScore;
    private Double totalMileage;
    private Integer totalEvents;
    private Double wearIndexTire;
    private Double wearIndexBrakes;
    private String maintenanceStatus;
    private String evolutionMilestonesJson;
    private LocalDateTime updatedAt;

    // Sub-components expected by controllers
    private List<ExperienceDto> experienceTimeline;
    private List<GraphNodeDto> graphNodes;
    private List<GraphEdgeDto> graphEdges;
    private List<VehicleEvolutionDto> vehicleEvolution;
    private VehicleLegacyDto vehicleLegacy;
}
