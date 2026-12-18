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
public class VehicleEvolutionDto {
    private Long id;
    private String vin;
    private String version;
    private String learnedExperiences;
    private LocalDateTime releaseTimestamp;
}
