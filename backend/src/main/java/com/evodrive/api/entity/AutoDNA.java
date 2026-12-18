package com.evodrive.api.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "auto_dna")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AutoDNA {

    @Id
    @Column(length = 17, nullable = false)
    private String vin;

    @Column(name = "overall_score", nullable = false)
    private Double overallScore; // Driving behavior / safety score (0 - 100)

    @Column(name = "total_mileage", nullable = false)
    private Double totalMileage;

    @Column(name = "total_events", nullable = false)
    private Integer totalEvents;

    @Column(name = "wear_index_tire", nullable = false)
    private Double wearIndexTire; // Tire wear index (0 - 100)

    @Column(name = "wear_index_brakes", nullable = false)
    private Double wearIndexBrakes; // Brake wear index (0 - 100)

    @Column(name = "maintenance_status", nullable = false)
    private String maintenanceStatus; // GOOD, SERVICE_RECOMMENDED, SERVICE_REQUIRED

    @Column(name = "evolution_milestones_json", columnDefinition = "TEXT")
    private String evolutionMilestonesJson; // JSON list of milestones: [ { "timestamp": "...", "title": "...", "description": "..." } ]

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
