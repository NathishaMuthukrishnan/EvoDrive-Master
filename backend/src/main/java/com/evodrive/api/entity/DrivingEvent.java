package com.evodrive.api.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "driving_events")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DrivingEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(length = 17, nullable = false)
    private String vin;

    @Column(nullable = false)
    private LocalDateTime timestamp;

    @Column(name = "event_type", nullable = false)
    private String eventType; // HARSH_BRAKING, OVER_SPEEDING, ENGINE_OVERHEAT, BATTERY_LOW, TIRE_PRESSURE_LOW, ECO_DRIVING, AGGRESSIVE_ACCEL, ANOMALY_DETECTED

    @Column(nullable = false)
    private String severity; // INFO, WARNING, CRITICAL

    @Column(nullable = false)
    private String description;

    @Column(name = "trigger_value")
    private Double triggerValue;

    @Column(name = "telemetry_id")
    private Long telemetryId;
}
