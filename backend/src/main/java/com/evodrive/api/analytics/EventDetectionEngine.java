package com.evodrive.api.analytics;

import com.evodrive.api.entity.DrivingEvent;
import com.evodrive.api.entity.Telemetry;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
@Slf4j
public class EventDetectionEngine {

    @Value("${evodrive.ml-service.url:http://localhost:8000}")
    private String mlServiceUrl;

    private final RestTemplate restTemplate = new RestTemplate();

    public List<DrivingEvent> detectEvents(Telemetry telemetry) {
        List<DrivingEvent> events = new ArrayList<>();

        // 1. Heuristics Event Detection Rules
        
        // Speed Limit Rule (Over-speeding)
        if (telemetry.getSpeed() != null && telemetry.getSpeed() > 120.0) {
            events.add(DrivingEvent.builder()
                    .vin(telemetry.getVin())
                    .timestamp(telemetry.getTimestamp())
                    .eventType("OVER_SPEEDING")
                    .severity("WARNING")
                    .description("Speed exceeded 120 km/h: " + telemetry.getSpeed() + " km/h")
                    .triggerValue(telemetry.getSpeed())
                    .build());
        }

        // Harsh Braking Rule (brake percentage > 80%)
        if (telemetry.getBrake() != null && telemetry.getBrake() > 80.0) {
            events.add(DrivingEvent.builder()
                    .vin(telemetry.getVin())
                    .timestamp(telemetry.getTimestamp())
                    .eventType("HARSH_BRAKING")
                    .severity("WARNING")
                    .description("Harsh braking detected. Percentage: " + telemetry.getBrake() + "%")
                    .triggerValue(telemetry.getBrake())
                    .build());
        }

        // Engine Temp Overheat Rule
        if (telemetry.getTemperature() != null && telemetry.getTemperature() > 105.0) {
            events.add(DrivingEvent.builder()
                    .vin(telemetry.getVin())
                    .timestamp(telemetry.getTimestamp())
                    .eventType("ENGINE_OVERHEAT")
                    .severity("CRITICAL")
                    .description("Engine overheating detected. Temp: " + telemetry.getTemperature() + "°C")
                    .triggerValue(telemetry.getTemperature())
                    .build());
        }

        // Battery level low Rule
        if (telemetry.getBatteryPercentage() != null && telemetry.getBatteryPercentage() < 15.0) {
            events.add(DrivingEvent.builder()
                    .vin(telemetry.getVin())
                    .timestamp(telemetry.getTimestamp())
                    .eventType("BATTERY_LOW")
                    .severity("WARNING")
                    .description("Battery level critically low: " + telemetry.getBatteryPercentage() + "%")
                    .triggerValue(telemetry.getBatteryPercentage())
                    .build());
        }

        // Tire pressure rules
        if (telemetry.getTyrePressure() != null && (telemetry.getTyrePressure() < 28.0 || telemetry.getTyrePressure() > 40.0)) {
            boolean isLow = telemetry.getTyrePressure() < 28.0;
            events.add(DrivingEvent.builder()
                    .vin(telemetry.getVin())
                    .timestamp(telemetry.getTimestamp())
                    .eventType(isLow ? "TIRE_PRESSURE_LOW" : "TIRE_PRESSURE_HIGH")
                    .severity("WARNING")
                    .description("Tyre pressure abnormal: " + telemetry.getTyrePressure() + " PSI")
                    .triggerValue(telemetry.getTyrePressure())
                    .build());
        }

        // Aggressive acceleration rule (acceleration > 4.0 m/s^2)
        if (telemetry.getAcceleration() != null && telemetry.getAcceleration() > 4.0) {
            events.add(DrivingEvent.builder()
                    .vin(telemetry.getVin())
                    .timestamp(telemetry.getTimestamp())
                    .eventType("AGGRESSIVE_ACCEL")
                    .severity("WARNING")
                    .description("Sudden high acceleration: " + telemetry.getAcceleration() + " m/s^2")
                    .triggerValue(telemetry.getAcceleration())
                    .build());
        }

        // High RPM Rule
        if (telemetry.getMotorRpm() != null && telemetry.getMotorRpm() > 5000.0) {
            events.add(DrivingEvent.builder()
                    .vin(telemetry.getVin())
                    .timestamp(telemetry.getTimestamp())
                    .eventType("HIGH_RPM")
                    .severity("INFO")
                    .description("High motor RPM: " + telemetry.getMotorRpm() + " RPM")
                    .triggerValue(telemetry.getMotorRpm())
                    .build());
        }

        // 2. Machine Learning-based Inference (FastAPI)
        callMlServiceForPredictions(telemetry, events);

        return events;
    }

    @SuppressWarnings("unchecked")
    private void callMlServiceForPredictions(Telemetry telemetry, List<DrivingEvent> events) {
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);

            // Derived features to feed the ML model
            double speed = telemetry.getSpeed() != null ? telemetry.getSpeed() : 0.0;
            double brakingIntensity = telemetry.getBrake() != null ? telemetry.getBrake() / 100.0 : 0.0;
            double steering = telemetry.getSteering() != null ? telemetry.getSteering() : 0.0;
            double latAccel = Math.sin(Math.toRadians(steering)) * (speed / 10.0);
            int gear = speed > 0 ? (int)(speed / 30.0) + 1 : 1;

            Map<String, Object> payload = new HashMap<>();
            payload.put("speed", speed);
            payload.put("rpm", telemetry.getMotorRpm() != null ? telemetry.getMotorRpm() : 1000.0);
            payload.put("engine_temp", telemetry.getTemperature() != null ? telemetry.getTemperature() : 85.0);
            payload.put("battery_level", telemetry.getBatteryPercentage() != null ? telemetry.getBatteryPercentage() : 80.0);
            payload.put("braking_intensity", brakingIntensity);
            payload.put("throttle_position", telemetry.getAcceleration() != null && telemetry.getAcceleration() > 0 ? telemetry.getAcceleration() * 15.0 : 0.0);
            payload.put("acceleration_x", telemetry.getAcceleration() != null ? telemetry.getAcceleration() : 0.0);
            payload.put("acceleration_y", latAccel);
            payload.put("acceleration_z", 9.8);
            payload.put("steering_angle", steering);
            payload.put("gear", gear);

            HttpEntity<Map<String, Object>> request = new HttpEntity<>(payload, headers);

            // Endpoint 1: driving style prediction
            String styleUrl = mlServiceUrl + "/predict/style";
            Map<String, Object> styleResponse = restTemplate.postForObject(styleUrl, request, Map.class);
            if (styleResponse != null && styleResponse.containsKey("driving_style")) {
                String drivingStyle = (String) styleResponse.get("driving_style");
                telemetry.setDrivingStyle(drivingStyle);
                log.debug("ML Service predicted driving style: {}", drivingStyle);
            } else {
                telemetry.setDrivingStyle("NORMAL");
            }

            // Endpoint 2: anomaly prediction
            String anomalyUrl = mlServiceUrl + "/predict/anomaly";
            Map<String, Object> anomalyResponse = restTemplate.postForObject(anomalyUrl, request, Map.class);
            if (anomalyResponse != null && anomalyResponse.containsKey("anomaly_detected")) {
                Boolean anomalyDetected = (Boolean) anomalyResponse.get("anomaly_detected");
                String anomalyType = (String) anomalyResponse.get("anomaly_type");
                
                telemetry.setAnomalyDetected(anomalyDetected);
                telemetry.setAnomalyType(anomalyType);
                
                if (Boolean.TRUE.equals(anomalyDetected)) {
                    events.add(DrivingEvent.builder()
                            .vin(telemetry.getVin())
                            .timestamp(telemetry.getTimestamp())
                            .eventType("ANOMALY_DETECTED")
                            .severity("CRITICAL")
                            .description("ML detected vehicle anomaly: " + anomalyType)
                            .triggerValue(1.0)
                            .build());
                    log.warn("ML Service detected vehicle anomaly: {}", anomalyType);
                }
            } else {
                telemetry.setAnomalyDetected(false);
                telemetry.setAnomalyType("OK");
            }

        } catch (Exception e) {
            log.warn("Failed to connect to ML service at {}. Using defaults. Error: {}", mlServiceUrl, e.getMessage());
            telemetry.setDrivingStyle("NORMAL");
            telemetry.setAnomalyDetected(false);
            telemetry.setAnomalyType("OK");
        }
    }
}
