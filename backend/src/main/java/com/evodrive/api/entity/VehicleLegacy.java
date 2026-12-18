package com.evodrive.api.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "vehicle_legacy")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VehicleLegacy {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String vin;

    @Column(name = "terrain_adaptation", columnDefinition = "TEXT")
    private String terrainAdaptation; // JSON configuration parameters for terrain control

    @Column(name = "battery_behaviour", columnDefinition = "TEXT")
    private String batteryBehaviour; // State of Health (SoH), charging patterns

    @Column(name = "maintenance_knowledge", columnDefinition = "TEXT")
    private String maintenanceKnowledge; // Cumulative anomaly thresholds

    @Column(name = "update_timestamp", nullable = false)
    private LocalDateTime updateTimestamp;
}
