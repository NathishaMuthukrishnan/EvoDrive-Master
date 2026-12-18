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
public class ExperienceDto {
    private Long id;
    private String vin;
    private String type;
    private LocalDateTime timestamp;
    private String description;
    private String dataKeyPoints; // JSON formatted string representing telemetry insights
}
