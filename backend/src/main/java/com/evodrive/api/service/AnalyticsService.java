package com.evodrive.api.service;

import com.evodrive.api.repository.DriverDNARepository;
import com.evodrive.api.repository.ExperienceRepository;
import com.evodrive.api.repository.VehicleRepository;
import com.evodrive.api.repository.AutoDNARepository;
import com.evodrive.api.repository.DrivingEventRepository;
import com.evodrive.api.entity.Vehicle;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;

@Service
public class AnalyticsService {

    @Autowired
    private VehicleRepository vehicleRepository;

    @Autowired
    private ExperienceRepository experienceRepository;

    @Autowired
    private DriverDNARepository driverDNARepository;

    @Autowired
    private AutoDNARepository autoDNARepository;

    @Autowired
    private DrivingEventRepository drivingEventRepository;

    public Map<String, Object> getFleetAnalytics() {
        Map<String, Object> stats = new HashMap<>();

        long totalVehicles = vehicleRepository.count();
        long totalExperiences = experienceRepository.count();
        long totalDriverProfiles = driverDNARepository.count();

        stats.put("totalVehicles", totalVehicles);
        stats.put("totalExperiences", totalExperiences);
        stats.put("totalDrivers", totalDriverProfiles);

        // Compute total mileage
        double totalMileage = vehicleRepository.findAll().stream()
                .mapToDouble(v -> v.getMileage() != null ? v.getMileage() : 0.0)
                .sum();
        stats.put("totalMileage", totalMileage);

        // Compute average safety score
        double avgSafetyScore = autoDNARepository.findAll().stream()
                .mapToDouble(d -> d.getOverallScore() != null ? d.getOverallScore() : 100.0)
                .average()
                .orElse(100.0);
        stats.put("averageSafetyScore", avgSafetyScore);

        // Compute critical alerts count
        long criticalAlerts = drivingEventRepository.countBySeverity("CRITICAL");
        stats.put("criticalAlertsCount", criticalAlerts);

        // Compute driving behavior distribution
        Map<String, Long> behaviorDist = new HashMap<>();
        driverDNARepository.findAll().forEach(dna -> {
            String profile = dna.getBehaviourClustering();
            behaviorDist.put(profile, behaviorDist.getOrDefault(profile, 0L) + 1);
        });

        // Set default values if empty so UI handles it gracefully
        if (behaviorDist.isEmpty()) {
            behaviorDist.put("Eco Driver", 1L);
            behaviorDist.put("Smooth Driver", 0L);
            behaviorDist.put("Aggressive Driver", 0L);
        }

        stats.put("behaviorDistribution", behaviorDist);

        // Average scores
        double avgEcoScore = driverDNARepository.findAll().stream()
                .mapToDouble(d -> d.getAverageEcoScore() != null ? d.getAverageEcoScore() : 0.0)
                .average()
                .orElse(82.5);
        double avgAggressiveScore = driverDNARepository.findAll().stream()
                .mapToDouble(d -> d.getAverageAggressiveScore() != null ? d.getAverageAggressiveScore() : 0.0)
                .average()
                .orElse(18.0);

        stats.put("averageEcoScore", avgEcoScore);
        stats.put("averageAggressiveScore", avgAggressiveScore);

        return stats;
    }
}
