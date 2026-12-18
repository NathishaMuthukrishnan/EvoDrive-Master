package com.evodrive.api.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "vehicle_evolution")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VehicleEvolution {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String vin;

    @Column(nullable = false)
    private String version; // e.g. "v1.0", "v1.1", "v2.0"

    @Column(name = "learned_experiences", columnDefinition = "TEXT")
    private String learnedExperiences; // Detailed log/JSON array of experiences integrated into this version

    @Column(name = "release_timestamp", nullable = false)
    private LocalDateTime releaseTimestamp;
}
