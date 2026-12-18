package com.evodrive.api.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "telemetry")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Telemetry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String vin;

    @Column(nullable = false)
    private LocalDateTime timestamp;

    private Double speed; // km/h
    private Double acceleration; // m/s^2
    private Double brake; // percentage (0 to 100)
    private Double steering; // angle in degrees

    @Column(name = "battery_percentage")
    private Double batteryPercentage;

    @Column(name = "road_type")
    private String roadType; // Highway, City, Mountain, Rough, etc.

    private String weather; // Sunny, Rain, Pothole, Flood, Snow, etc.

    private Double latitude;
    private Double longitude;

    @Column(name = "motor_rpm")
    private Double motorRpm;

    private Double temperature; // Celsius

    @Column(name = "tyre_pressure")
    private Double tyrePressure; // PSI

    @Column(name = "driving_style")
    private String drivingStyle;

    @Column(name = "anomaly_detected")
    private Boolean anomalyDetected;

    @Column(name = "anomaly_type")
    private String anomalyType;
}
