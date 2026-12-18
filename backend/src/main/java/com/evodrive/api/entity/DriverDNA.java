package com.evodrive.api.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "driver_dna")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DriverDNA {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "license_number", unique = true, nullable = false)
    private String licenseNumber;

    @Column(name = "behaviour_clustering", nullable = false)
    private String behaviourClustering; // e.g. "Aggressive Driver", "Eco Driver", "Smooth Driver"

    @Column(name = "average_eco_score", nullable = false)
    private Double averageEcoScore; // Scale 0-100

    @Column(name = "average_aggressive_score", nullable = false)
    private Double averageAggressiveScore; // Scale 0-100

    @Column(name = "update_timestamp", nullable = false)
    private LocalDateTime updateTimestamp;
}
