package com.evodrive.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TelemetryDto {

    private Long id;

    @NotBlank(message = "VIN is required")
    private String vin;

    @NotNull(message = "Timestamp is required")
    private LocalDateTime timestamp;

    private Double speed;
    private Double rpm;
    private Double engineTemp;
    private Double batteryLevel;
    private Double brakingIntensity;
    private Double throttlePosition;
    private Double accelerationX;
    private Double accelerationY;
    private Double accelerationZ;
    private Double steeringAngle;
    private Integer gear;
    private Double tirePressureFrontLeft;
    private Double tirePressureFrontRight;
    private Double tirePressureRearLeft;
    private Double tirePressureRearRight;
    private Double latitude;
    private Double longitude;
    private Double fuelLevel;
    private Double externalTemp;
    private String weatherCondition;
    private String drivingStyle;
    private Boolean anomalyDetected;
    private String anomalyType;
}
