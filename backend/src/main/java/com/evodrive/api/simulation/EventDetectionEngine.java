package com.evodrive.api.simulation;

import com.evodrive.api.entity.DrivingEvent;
import com.evodrive.api.entity.Telemetry;
import com.evodrive.api.repository.DrivingEventRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service("simulationEventDetectionEngine")
@Slf4j
public class EventDetectionEngine {

    @Autowired
    private DrivingEventRepository drivingEventRepository;

    public List<DrivingEvent> detectEvents(Telemetry telemetry) {
        List<DrivingEvent> events = new ArrayList<>();

        // Rule 1: Harsh Braking (Brake > 80%)
        if (telemetry.getBrake() != null && telemetry.getBrake() > 80.0) {
            events.add(DrivingEvent.builder()
                    .vin(telemetry.getVin())
                    .telemetryId(telemetry.getId())
                    .eventType("HARSH_BRAKING")
                    .timestamp(telemetry.getTimestamp())
                    .severity("WARNING")
                    .description("Harsh braking detected: Brake application at " + telemetry.getBrake() + "%")
                    .build());
        }

        // Rule 2: Over Speeding (Speed > 120 km/h)
        if (telemetry.getSpeed() != null && telemetry.getSpeed() > 120.0) {
            events.add(DrivingEvent.builder()
                    .vin(telemetry.getVin())
                    .telemetryId(telemetry.getId())
                    .eventType("OVER_SPEEDING")
                    .timestamp(telemetry.getTimestamp())
                    .severity("WARNING")
                    .description("Over-speeding detected: Vehicle speed at " + telemetry.getSpeed() + " km/h")
                    .build());
        }

        // Rule 3: Rough Terrain (Road = Rough)
        if ("Rough".equalsIgnoreCase(telemetry.getRoadType())) {
            events.add(DrivingEvent.builder()
                    .vin(telemetry.getVin())
                    .telemetryId(telemetry.getId())
                    .eventType("ROUGH_TERRAIN")
                    .timestamp(telemetry.getTimestamp())
                    .severity("INFO")
                    .description("Rough terrain driving detected: Road type is Rough")
                    .build());
        }

        // Rule 4: Heat Event (Temperature > 95°C)
        if (telemetry.getTemperature() != null && telemetry.getTemperature() > 95.0) {
            events.add(DrivingEvent.builder()
                    .vin(telemetry.getVin())
                    .telemetryId(telemetry.getId())
                    .eventType("HEAT_EVENT")
                    .timestamp(telemetry.getTimestamp())
                    .severity("CRITICAL")
                    .description("Component overheating detected: Temperature is " + telemetry.getTemperature() + " C")
                    .build());
        }

        // Rule 5: Battery Stress Event (Battery Charging + High Temp > 45°C or High RPM > 7000 + Temp > 50°C)
        if (telemetry.getBatteryPercentage() != null && telemetry.getTemperature() != null) {
            boolean isBatteryStress = (telemetry.getTemperature() > 50.0 && telemetry.getMotorRpm() != null && telemetry.getMotorRpm() > 6000);
            if (isBatteryStress) {
                events.add(DrivingEvent.builder()
                        .vin(telemetry.getVin())
                        .telemetryId(telemetry.getId())
                        .eventType("BATTERY_STRESS")
                        .timestamp(telemetry.getTimestamp())
                        .severity("WARNING")
                        .description("Battery thermal stress: Temperature is " + telemetry.getTemperature() + " C at " + telemetry.getMotorRpm() + " RPM")
                        .build());
            }
        }

        // Rule 6: Heavy Rain Event
        if ("Rain".equalsIgnoreCase(telemetry.getWeather())) {
            events.add(DrivingEvent.builder()
                    .vin(telemetry.getVin())
                    .telemetryId(telemetry.getId())
                    .eventType("RAIN_WEATHER")
                    .timestamp(telemetry.getTimestamp())
                    .severity("INFO")
                    .description("Precipitation detected: Operating in Rain weather")
                    .build());
        }

        // Save detected events and log
        if (!events.isEmpty()) {
            drivingEventRepository.saveAll(events);
            log.info("Detected {} events for VIN {}", events.size(), telemetry.getVin());
        }

        return events;
    }
}
