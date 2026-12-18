package com.evodrive.api.service;

import com.evodrive.api.dto.DriverDnaDto;
import com.evodrive.api.entity.Driver;
import com.evodrive.api.entity.DriverDNA;
import com.evodrive.api.entity.DrivingEvent;
import com.evodrive.api.entity.Telemetry;
import com.evodrive.api.exception.ResourceNotFoundException;
import com.evodrive.api.mapper.DriverDnaMapper;
import com.evodrive.api.repository.DriverDNARepository;
import com.evodrive.api.repository.DriverRepository;
import com.evodrive.api.repository.DrivingEventRepository;
import com.evodrive.api.repository.TelemetryRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
@Slf4j
public class DriverService {

    @Autowired
    private DriverRepository driverRepository;

    @Autowired
    private DriverDNARepository driverDNARepository;

    @Autowired
    private TelemetryRepository telemetryRepository;

    @Autowired
    private DrivingEventRepository drivingEventRepository;

    @Autowired
    private DriverDnaMapper driverDnaMapper;

    public Driver createDriver(Driver driver) {
        if (driverRepository.findByLicenseNumber(driver.getLicenseNumber()).isPresent()) {
            throw new IllegalArgumentException("Driver with this license number already exists");
        }
        return driverRepository.save(driver);
    }

    public List<Driver> getAllDrivers() {
        return driverRepository.findAll();
    }

    public Driver getDriverById(Long id) {
        return driverRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Driver not found with ID: " + id));
    }

    @Transactional
    public DriverDnaDto evaluateDriverDna(String vin, String licenseNumber) {
        // Fetch last 50 telemetry points and events for classification heuristic
        List<Telemetry> telemetryPoints = telemetryRepository.findByVinOrderByTimestampDesc(vin, PageRequest.of(0, 50));
        List<DrivingEvent> events = drivingEventRepository.findByVinOrderByTimestampDesc(vin, PageRequest.of(0, 30));

        long aggressiveEvents = events.stream()
                .filter(e -> "HARSH_BRAKING".equals(e.getEventType()) || "OVER_SPEEDING".equals(e.getEventType()))
                .count();

        long ecoEvents = telemetryPoints.stream()
                .filter(t -> t.getSpeed() != null && t.getSpeed() >= 40.0 && t.getSpeed() <= 80.0 && (t.getBrake() == null || t.getBrake() < 20.0))
                .count();

        long mountainRoads = telemetryPoints.stream()
                .filter(t -> "Mountain".equalsIgnoreCase(t.getRoadType()))
                .count();

        long nightDrives = telemetryPoints.stream()
                .filter(t -> t.getTimestamp() != null && (t.getTimestamp().getHour() >= 20 || t.getTimestamp().getHour() <= 5))
                .count();

        double aggressiveScore = Math.min(100.0, 10.0 + (aggressiveEvents * 15.0));
        double ecoScore = Math.max(0.0, 95.0 - (aggressiveEvents * 20.0) + (ecoEvents * 0.5));
        if (ecoScore > 100.0) ecoScore = 100.0;

        String profile = "Smooth Driver";
        if (aggressiveScore > 50.0) {
            profile = "Aggressive Driver";
        } else if (ecoScore > 80.0) {
            profile = "Eco Driver";
        }

        if (mountainRoads > 25) {
            profile = "Mountain Driver";
        } else if (nightDrives > 25) {
            profile = "Night Driver";
        }

        Optional<DriverDNA> dnaOpt = driverDNARepository.findByLicenseNumber(licenseNumber);
        DriverDNA dna;
        if (dnaOpt.isPresent()) {
            dna = dnaOpt.get();
            dna.setBehaviourClustering(profile);
            dna.setAverageEcoScore(ecoScore);
            dna.setAverageAggressiveScore(aggressiveScore);
            dna.setUpdateTimestamp(LocalDateTime.now());
        } else {
            dna = DriverDNA.builder()
                    .licenseNumber(licenseNumber)
                    .behaviourClustering(profile)
                    .averageEcoScore(ecoScore)
                    .averageAggressiveScore(aggressiveScore)
                    .updateTimestamp(LocalDateTime.now())
                    .build();
        }

        DriverDNA saved = driverDNARepository.save(dna);
        return driverDnaMapper.toDto(saved);
    }

    public DriverDnaDto getDriverDna(String licenseNumber) {
        DriverDNA dna = driverDNARepository.findByLicenseNumber(licenseNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Driver DNA not found for license: " + licenseNumber));
        return driverDnaMapper.toDto(dna);
    }
}
