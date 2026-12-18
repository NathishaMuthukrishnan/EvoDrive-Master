package com.evodrive.api.experience;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.evodrive.api.entity.AutoDNA;
import com.evodrive.api.entity.DrivingEvent;
import com.evodrive.api.entity.Telemetry;
import com.evodrive.api.entity.Experience;
import com.evodrive.api.entity.ExperienceGraph;
import com.evodrive.api.repository.AutoDNARepository;
import com.evodrive.api.repository.DrivingEventRepository;
import com.evodrive.api.repository.ExperienceRepository;
import com.evodrive.api.repository.ExperienceGraphRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Component
@Slf4j
public class ExperienceEngine {

    @Autowired
    private DrivingEventRepository eventRepository;

    @Autowired
    private ExperienceRepository experienceRepository;

    @Autowired
    private AutoDNARepository autoDnaRepository;

    @Autowired
    private ExperienceGraphRepository experienceGraphRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Transactional
    public void processTelemetryAndEvents(Telemetry telemetry, List<DrivingEvent> newEvents) {
        String vin = telemetry.getVin();
        LocalDateTime now = telemetry.getTimestamp();

        // 1. Fetch recent events (last 5 minutes)
        LocalDateTime fiveMinsAgo = now.minusMinutes(5);
        List<DrivingEvent> recentEvents = eventRepository.findByVinAndTimestampAfterOrderByTimestampAsc(vin, fiveMinsAgo);
        recentEvents.addAll(newEvents);

        List<Experience> detectedExperiences = new ArrayList<>();

        // 2. Identify experiences
        checkBrakeAbuse(vin, now, recentEvents, detectedExperiences);
        checkGripLoss(vin, now, telemetry, recentEvents, detectedExperiences);
        checkThermalStress(vin, now, telemetry, recentEvents, detectedExperiences);
        checkBatteryDegradation(vin, now, telemetry, recentEvents, detectedExperiences);
        checkEcoCruise(vin, now, telemetry, recentEvents, detectedExperiences);

        // 3. Persist detected experiences
        for (Experience exp : detectedExperiences) {
            experienceRepository.save(exp);
            log.info("Experience Detected: {} for vehicle {}", exp.getType(), vin);
            saveGraphEdgesForExperience(telemetry, exp, recentEvents);
        }

        // 4. Update AutoDNA
        updateAutoDNA(vin, telemetry, newEvents, detectedExperiences);
    }

    private void checkBrakeAbuse(String vin, LocalDateTime now, List<DrivingEvent> events, List<Experience> detected) {
        long harshBrakesCount = events.stream()
                .filter(e -> "HARSH_BRAKING".equals(e.getEventType()))
                .count();

        if (harshBrakesCount >= 3) {
            boolean exists = experienceRepository.findByVinOrderByTimestampDesc(vin).stream()
                    .anyMatch(exp -> "BRAKE_ABUSE".equals(exp.getType()) && exp.getTimestamp().isAfter(now.minusMinutes(3)));

            if (!exists) {
                List<DrivingEvent> triggers = events.stream()
                        .filter(e -> "HARSH_BRAKING".equals(e.getEventType()))
                        .toList();

                String graphJson = generateReactFlowGraph("BRAKE_ABUSE", "Brake Abuse", triggers, "CRITICAL");

                detected.add(Experience.builder()
                        .vin(vin)
                        .type("BRAKE_ABUSE")
                        .timestamp(now)
                        .description("Frequent harsh braking triggers severe brake thermal cycle and physical wear.")
                        .dataKeyPoints(graphJson)
                        .build());
            }
        }
    }

    private void checkGripLoss(String vin, LocalDateTime now, Telemetry telemetry, List<DrivingEvent> events, List<Experience> detected) {
        boolean hasHarshBraking = events.stream().anyMatch(e -> "HARSH_BRAKING".equals(e.getEventType()));
        boolean isWet = telemetry.getWeather() != null && 
                (telemetry.getWeather().equalsIgnoreCase("Rainy") || telemetry.getWeather().equalsIgnoreCase("Rain") || telemetry.getWeather().equalsIgnoreCase("Snowy"));
        
        // Lateral acceleration / slip indicator derived from acceleration and steering
        boolean lateralSlipping = telemetry.getAcceleration() != null && Math.abs(telemetry.getAcceleration()) > 4.0 && 
                telemetry.getSteering() != null && Math.abs(telemetry.getSteering()) > 30.0;

        if ((hasHarshBraking && isWet) || lateralSlipping) {
            boolean exists = experienceRepository.findByVinOrderByTimestampDesc(vin).stream()
                    .anyMatch(exp -> "GRIP_LOSS".equals(exp.getType()) && exp.getTimestamp().isAfter(now.minusMinutes(2)));

            if (!exists) {
                List<DrivingEvent> triggers = events.stream()
                        .filter(e -> "HARSH_BRAKING".equals(e.getEventType()) || "ANOMALY_DETECTED".equals(e.getEventType()))
                        .toList();

                String graphJson = generateReactFlowGraph("GRIP_LOSS", "Grip Loss / Slipping", triggers, "WARNING");

                detected.add(Experience.builder()
                        .vin(vin)
                        .type("GRIP_LOSS")
                        .timestamp(now)
                        .description("Loss of traction detected under adverse road conditions (Weather: " + telemetry.getWeather() + ").")
                        .dataKeyPoints(graphJson)
                        .build());
            }
        }
    }

    private void checkThermalStress(String vin, LocalDateTime now, Telemetry telemetry, List<DrivingEvent> events, List<Experience> detected) {
        boolean hasOverheat = events.stream().anyMatch(e -> "ENGINE_OVERHEAT".equals(e.getEventType())) ||
                (telemetry.getTemperature() != null && telemetry.getTemperature() > 102.0);

        if (hasOverheat) {
            boolean exists = experienceRepository.findByVinOrderByTimestampDesc(vin).stream()
                    .anyMatch(exp -> "THERMAL_STRESS".equals(exp.getType()) && exp.getTimestamp().isAfter(now.minusMinutes(5)));

            if (!exists) {
                List<DrivingEvent> triggers = events.stream()
                        .filter(e -> "ENGINE_OVERHEAT".equals(e.getEventType()) || "HIGH_RPM".equals(e.getEventType()))
                        .toList();

                String graphJson = generateReactFlowGraph("THERMAL_STRESS", "Thermal Stress", triggers, "CRITICAL");

                detected.add(Experience.builder()
                        .vin(vin)
                        .type("THERMAL_STRESS")
                        .timestamp(now)
                        .description("Engine cooling system stress or high load thermal threshold exceeded.")
                        .dataKeyPoints(graphJson)
                        .build());
            }
        }
    }

    private void checkBatteryDegradation(String vin, LocalDateTime now, Telemetry telemetry, List<DrivingEvent> events, List<Experience> detected) {
        boolean isBatteryLow = events.stream().anyMatch(e -> "BATTERY_LOW".equals(e.getEventType()));
        boolean batteryAnomaly = events.stream().anyMatch(e -> "ANOMALY_DETECTED".equals(e.getEventType()) && e.getDescription().toLowerCase().contains("battery"));

        if (isBatteryLow || batteryAnomaly) {
            boolean exists = experienceRepository.findByVinOrderByTimestampDesc(vin).stream()
                    .anyMatch(exp -> "BATTERY_DEGRADATION".equals(exp.getType()) && exp.getTimestamp().isAfter(now.minusMinutes(10)));

            if (!exists) {
                List<DrivingEvent> triggers = events.stream()
                        .filter(e -> "BATTERY_LOW".equals(e.getEventType()) || "ANOMALY_DETECTED".equals(e.getEventType()))
                        .toList();

                String graphJson = generateReactFlowGraph("BATTERY_DEGRADATION", "Battery Degradation Risk", triggers, "WARNING");

                detected.add(Experience.builder()
                        .vin(vin)
                        .type("BATTERY_DEGRADATION")
                        .timestamp(now)
                        .description("Accelerated voltage drop or anomalous charge depletion signature.")
                        .dataKeyPoints(graphJson)
                        .build());
            }
        }
    }

    private void checkEcoCruise(String vin, LocalDateTime now, Telemetry telemetry, List<DrivingEvent> events, List<Experience> detected) {
        boolean correctSpeed = telemetry.getSpeed() != null && telemetry.getSpeed() >= 50.0 && telemetry.getSpeed() <= 100.0;
        boolean smoothBraking = telemetry.getBrake() == null || telemetry.getBrake() < 10.0;
        
        boolean hasWarnings = events.stream()
                .anyMatch(e -> "WARNING".equals(e.getSeverity()) || "CRITICAL".equals(e.getSeverity()));

        if (correctSpeed && smoothBraking && !hasWarnings) {
            boolean exists = experienceRepository.findByVinOrderByTimestampDesc(vin).stream()
                    .anyMatch(exp -> "ECO_CRUISE".equals(exp.getType()) && exp.getTimestamp().isAfter(now.minusMinutes(3)));

            if (!exists) {
                String graphJson = generateReactFlowGraph("ECO_CRUISE", "Eco Cruise Mode", new ArrayList<>(), "INFO");

                detected.add(Experience.builder()
                        .vin(vin)
                        .type("ECO_CRUISE")
                        .timestamp(now)
                        .description("Highly efficient cruise speed maintained. Power delivery optimized.")
                        .dataKeyPoints(graphJson)
                        .build());
            }
        }
    }

    private String generateReactFlowGraph(String expId, String expLabel, List<DrivingEvent> triggers, String severity) {
        try {
            Map<String, Object> graph = new HashMap<>();
            List<Map<String, Object>> nodes = new ArrayList<>();
            List<Map<String, Object>> edges = new ArrayList<>();

            // Experience Node
            Map<String, Object> expNode = new HashMap<>();
            expNode.put("id", expId);
            expNode.put("type", "experienceNode");
            
            Map<String, Object> expData = new HashMap<>();
            expData.put("label", expLabel);
            expData.put("severity", severity);
            expNode.put("data", expData);
            
            Map<String, Object> expPos = new HashMap<>();
            expPos.put("x", 400);
            expPos.put("y", 150);
            expNode.put("position", expPos);
            nodes.add(expNode);

            // Trigger Event Nodes
            int yPos = 50;
            for (DrivingEvent event : triggers) {
                String nodeId = "event-" + (event.getId() != null ? event.getId() : UUID.randomUUID().toString().substring(0, 8));
                
                Map<String, Object> node = new HashMap<>();
                node.put("id", nodeId);
                node.put("type", "eventNode");
                
                Map<String, Object> data = new HashMap<>();
                data.put("label", event.getEventType() + " (" + event.getTriggerValue() + ")");
                data.put("timestamp", event.getTimestamp().format(DateTimeFormatter.ofPattern("HH:mm:ss")));
                data.put("severity", event.getSeverity());
                node.put("data", data);
                
                Map<String, Object> pos = new HashMap<>();
                pos.put("x", 100);
                pos.put("y", yPos);
                node.put("position", pos);
                nodes.add(node);

                Map<String, Object> edge = new HashMap<>();
                edge.put("id", "edge-" + nodeId + "-" + expId);
                edge.put("source", nodeId);
                edge.put("target", expId);
                edge.put("animated", true);
                edges.add(edge);

                yPos += 100;
            }

            if (triggers.isEmpty()) {
                Map<String, Object> node = new HashMap<>();
                node.put("id", "info-smooth");
                node.put("type", "eventNode");
                
                Map<String, Object> data = new HashMap<>();
                data.put("label", "Smooth Telemetry Flow");
                data.put("timestamp", LocalDateTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss")));
                data.put("severity", "INFO");
                node.put("data", data);
                
                Map<String, Object> pos = new HashMap<>();
                pos.put("x", 100);
                pos.put("y", 150);
                node.put("position", pos);
                nodes.add(node);

                Map<String, Object> edge = new HashMap<>();
                edge.put("id", "edge-smooth-cruise");
                edge.put("source", "info-smooth");
                edge.put("target", expId);
                edge.put("animated", true);
                edges.add(edge);
            }

            graph.put("nodes", nodes);
            graph.put("edges", edges);

            return objectMapper.writeValueAsString(graph);
        } catch (Exception e) {
            log.error("Failed to generate React Flow Graph JSON", e);
            return "{}";
        }
    }

    private void updateAutoDNA(String vin, Telemetry telemetry, List<DrivingEvent> events, List<Experience> experiences) {
        AutoDNA dna = autoDnaRepository.findById(vin).orElseGet(() -> {
            log.info("Initializing new AutoDNA profile for VIN: {}", vin);
            return AutoDNA.builder()
                    .vin(vin)
                    .overallScore(100.0)
                    .totalMileage(telemetry.getSpeed() != null ? telemetry.getSpeed() / 3600.0 : 0.0)
                    .totalEvents(0)
                    .wearIndexTire(0.0)
                    .wearIndexBrakes(0.0)
                    .maintenanceStatus("GOOD")
                    .evolutionMilestonesJson("[]")
                    .updatedAt(LocalDateTime.now())
                    .build();
        });

        // 1. Update cumulative mileage
        if (telemetry.getSpeed() != null) {
            double deltaMileage = telemetry.getSpeed() / 3600.0;
            dna.setTotalMileage(dna.getTotalMileage() + deltaMileage);
        }

        // 2. Update events count
        dna.setTotalEvents(dna.getTotalEvents() + events.size());

        // 3. Score adjustments
        double score = dna.getOverallScore();
        for (DrivingEvent event : events) {
            if ("CRITICAL".equals(event.getSeverity())) {
                score -= 10.0;
            } else if ("WARNING".equals(event.getSeverity())) {
                score -= 2.0;
            }
        }
        for (Experience exp : experiences) {
            if ("ECO_CRUISE".equals(exp.getType())) {
                score += 3.0;
            } else if ("BRAKE_ABUSE".equals(exp.getType())) {
                score -= 5.0;
            } else if ("GRIP_LOSS".equals(exp.getType())) {
                score -= 2.0;
            }
        }
        dna.setOverallScore(Math.max(30.0, Math.min(100.0, score)));

        // 4. Wear indices
        double tireWear = dna.getWearIndexTire();
        double brakeWear = dna.getWearIndexBrakes();

        for (DrivingEvent event : events) {
            if ("HARSH_BRAKING".equals(event.getEventType())) {
                brakeWear += 0.2;
            }
            if ("TIRE_PRESSURE_LOW".equals(event.getEventType())) {
                tireWear += 0.15;
            }
            if ("TIRE_PRESSURE_HIGH".equals(event.getEventType())) {
                tireWear += 0.05;
            }
        }
        dna.setWearIndexTire(Math.min(100.0, tireWear));
        dna.setWearIndexBrakes(Math.min(100.0, brakeWear));

        // 5. Maintenance status
        if (dna.getWearIndexTire() > 80.0 || dna.getWearIndexBrakes() > 80.0 || dna.getOverallScore() < 50.0) {
            dna.setMaintenanceStatus("SERVICE_REQUIRED");
        } else if (dna.getWearIndexTire() > 50.0 || dna.getWearIndexBrakes() > 50.0 || dna.getOverallScore() < 70.0) {
            dna.setMaintenanceStatus("SERVICE_RECOMMENDED");
        } else {
            dna.setMaintenanceStatus("GOOD");
        }

        // 6. Append evolution milestones
        List<Map<String, Object>> milestones = new ArrayList<>();
        try {
            if (dna.getEvolutionMilestonesJson() != null && !dna.getEvolutionMilestonesJson().isEmpty()) {
                milestones = objectMapper.readValue(dna.getEvolutionMilestonesJson(), List.class);
            }
        } catch (Exception e) {
            log.error("Failed to parse milestones JSON", e);
        }

        boolean milestoneAdded = false;

        if (milestones.isEmpty()) {
            Map<String, Object> inception = new HashMap<>();
            inception.put("timestamp", LocalDateTime.now().toString());
            inception.put("title", "AutoDNA Passport Initialized");
            inception.put("description", "Lifelong vehicle passport started for VIN " + vin);
            milestones.add(inception);
            milestoneAdded = true;
        }

        for (Experience exp : experiences) {
            final String expType = exp.getType();
            boolean alreadyUnlocked = milestones.stream().anyMatch(m -> m.get("title").toString().contains(expType));
            if (!alreadyUnlocked) {
                Map<String, Object> milestone = new HashMap<>();
                milestone.put("timestamp", LocalDateTime.now().toString());
                milestone.put("title", "Unlocked Experience: " + expType);
                milestone.put("description", "Vehicle completed its first " + expType.replace("_", " ") + " experience.");
                milestones.add(milestone);
                milestoneAdded = true;
            }
        }

        if (milestoneAdded) {
            try {
                dna.setEvolutionMilestonesJson(objectMapper.writeValueAsString(milestones));
            } catch (Exception e) {
                log.error("Failed to write milestones JSON", e);
            }
        }

        dna.setUpdatedAt(LocalDateTime.now());
        autoDnaRepository.save(dna);
    }

    private void saveGraphEdgesForExperience(Telemetry telemetry, Experience exp, List<DrivingEvent> events) {
        String vin = exp.getVin();
        LocalDateTime now = exp.getTimestamp();

        if ("BRAKE_ABUSE".equals(exp.getType())) {
            if (!experienceGraphRepository.existsByVinAndSourceNodeIdAndTargetNodeId(vin, "EVENT:HARSH_BRAKING", "EXPERIENCE:BRAKE_ABUSE")) {
                experienceGraphRepository.save(ExperienceGraph.builder()
                        .vin(vin)
                        .sourceNodeId("EVENT:HARSH_BRAKING")
                        .targetNodeId("EXPERIENCE:BRAKE_ABUSE")
                        .edgeType("TRIGGERS")
                        .timestamp(now)
                        .build());
            }
        } else if ("GRIP_LOSS".equals(exp.getType())) {
            boolean isWet = telemetry.getWeather() != null && 
                    (telemetry.getWeather().equalsIgnoreCase("Rainy") || telemetry.getWeather().equalsIgnoreCase("Rain") || telemetry.getWeather().equalsIgnoreCase("Snowy"));
            if (isWet) {
                String weatherSource = "WEATHER:" + telemetry.getWeather().toUpperCase();
                if (!experienceGraphRepository.existsByVinAndSourceNodeIdAndTargetNodeId(vin, weatherSource, "EXPERIENCE:GRIP_LOSS")) {
                    experienceGraphRepository.save(ExperienceGraph.builder()
                            .vin(vin)
                            .sourceNodeId(weatherSource)
                            .targetNodeId("EXPERIENCE:GRIP_LOSS")
                            .edgeType("INFLUENCES")
                            .timestamp(now)
                            .build());
                }
            }
            boolean hasHarshBraking = events.stream().anyMatch(e -> "HARSH_BRAKING".equals(e.getEventType()));
            if (hasHarshBraking) {
                if (!experienceGraphRepository.existsByVinAndSourceNodeIdAndTargetNodeId(vin, "EVENT:HARSH_BRAKING", "EXPERIENCE:GRIP_LOSS")) {
                    experienceGraphRepository.save(ExperienceGraph.builder()
                            .vin(vin)
                            .sourceNodeId("EVENT:HARSH_BRAKING")
                            .targetNodeId("EXPERIENCE:GRIP_LOSS")
                            .edgeType("TRIGGERS")
                            .timestamp(now)
                            .build());
                }
            }
            boolean lateralSlipping = telemetry.getAcceleration() != null && Math.abs(telemetry.getAcceleration()) > 4.0 && 
                    telemetry.getSteering() != null && Math.abs(telemetry.getSteering()) > 30.0;
            if (lateralSlipping) {
                if (!experienceGraphRepository.existsByVinAndSourceNodeIdAndTargetNodeId(vin, "TELEMETRY:SLIP_DETECTED", "EXPERIENCE:GRIP_LOSS")) {
                    experienceGraphRepository.save(ExperienceGraph.builder()
                            .vin(vin)
                            .sourceNodeId("TELEMETRY:SLIP_DETECTED")
                            .targetNodeId("EXPERIENCE:GRIP_LOSS")
                            .edgeType("CAUSES")
                            .timestamp(now)
                            .build());
                }
            }
        } else if ("THERMAL_STRESS".equals(exp.getType())) {
            boolean hasOverheatEvent = events.stream().anyMatch(e -> "ENGINE_OVERHEAT".equals(e.getEventType()));
            if (hasOverheatEvent) {
                if (!experienceGraphRepository.existsByVinAndSourceNodeIdAndTargetNodeId(vin, "EVENT:ENGINE_OVERHEAT", "EXPERIENCE:THERMAL_STRESS")) {
                    experienceGraphRepository.save(ExperienceGraph.builder()
                            .vin(vin)
                            .sourceNodeId("EVENT:ENGINE_OVERHEAT")
                            .targetNodeId("EXPERIENCE:THERMAL_STRESS")
                            .edgeType("TRIGGERS")
                            .timestamp(now)
                            .build());
                }
            }
            if (telemetry.getTemperature() != null && telemetry.getTemperature() > 102.0) {
                if (!experienceGraphRepository.existsByVinAndSourceNodeIdAndTargetNodeId(vin, "TELEMETRY:HIGH_TEMP", "EXPERIENCE:THERMAL_STRESS")) {
                    experienceGraphRepository.save(ExperienceGraph.builder()
                            .vin(vin)
                            .sourceNodeId("TELEMETRY:HIGH_TEMP")
                            .targetNodeId("EXPERIENCE:THERMAL_STRESS")
                            .edgeType("CAUSES")
                            .timestamp(now)
                            .build());
                }
            }
        } else if ("BATTERY_DEGRADATION".equals(exp.getType())) {
            boolean isBatteryLow = events.stream().anyMatch(e -> "BATTERY_LOW".equals(e.getEventType()));
            if (isBatteryLow) {
                if (!experienceGraphRepository.existsByVinAndSourceNodeIdAndTargetNodeId(vin, "EVENT:BATTERY_LOW", "EXPERIENCE:BATTERY_DEGRADATION")) {
                    experienceGraphRepository.save(ExperienceGraph.builder()
                            .vin(vin)
                            .sourceNodeId("EVENT:BATTERY_LOW")
                            .targetNodeId("EXPERIENCE:BATTERY_DEGRADATION")
                            .edgeType("TRIGGERS")
                            .timestamp(now)
                            .build());
                }
            }
            boolean isAnomaly = events.stream().anyMatch(e -> "ANOMALY_DETECTED".equals(e.getEventType()) && e.getDescription().toLowerCase().contains("battery"));
            if (isAnomaly) {
                if (!experienceGraphRepository.existsByVinAndSourceNodeIdAndTargetNodeId(vin, "EVENT:BATTERY_ANOMALY", "EXPERIENCE:BATTERY_DEGRADATION")) {
                    experienceGraphRepository.save(ExperienceGraph.builder()
                            .vin(vin)
                            .sourceNodeId("EVENT:BATTERY_ANOMALY")
                            .targetNodeId("EXPERIENCE:BATTERY_DEGRADATION")
                            .edgeType("TRIGGERS")
                            .timestamp(now)
                            .build());
                }
            }
        } else if ("ECO_CRUISE".equals(exp.getType())) {
            if (!experienceGraphRepository.existsByVinAndSourceNodeIdAndTargetNodeId(vin, "TELEMETRY:SMOOTH_SPEED", "EXPERIENCE:ECO_CRUISE")) {
                experienceGraphRepository.save(ExperienceGraph.builder()
                        .vin(vin)
                        .sourceNodeId("TELEMETRY:SMOOTH_SPEED")
                        .targetNodeId("EXPERIENCE:ECO_CRUISE")
                        .edgeType("INFLUENCES")
                        .timestamp(now)
                        .build());
            }
        }
    }
}
