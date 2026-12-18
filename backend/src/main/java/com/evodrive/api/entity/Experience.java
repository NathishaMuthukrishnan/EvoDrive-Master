package com.evodrive.api.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "experiences")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Experience {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String vin;

    @Column(nullable = false)
    private String type; // e.g. WET_ROAD_BRAKING, ROUGH_ROAD_SUSPENSION, HIGH_TEMP_COOLING

    @Column(nullable = false)
    private LocalDateTime timestamp;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "data_key_points", columnDefinition = "TEXT")
    private String dataKeyPoints; // Stored as a JSON string to represent dynamic telemetry patterns
}
