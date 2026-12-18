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
public class DriverDnaDto {
    private Long id;
    private String licenseNumber;
    private String behaviourClustering;
    private Double averageEcoScore;
    private Double averageAggressiveScore;
    private LocalDateTime updateTimestamp;
}
