package com.evodrive.api.service;

import com.evodrive.api.dto.*;
import com.evodrive.api.entity.*;
import com.evodrive.api.exception.ResourceNotFoundException;
import com.evodrive.api.mapper.*;
import com.evodrive.api.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class VehicleService {

    @Autowired
    private VehicleRepository vehicleRepository;

    @Autowired
    private DriverRepository driverRepository;

    @Autowired
    private AutoDNARepository autoDnaRepository;

    @Autowired
    private ExperienceRepository experienceRepository;

    @Autowired
    private ExperienceGraphRepository experienceGraphRepository;

    @Autowired
    private VehicleEvolutionRepository vehicleEvolutionRepository;

    @Autowired
    private VehicleLegacyRepository vehicleLegacyRepository;

    @Autowired
    private VehicleMapper vehicleMapper;

    @Autowired
    private DriverMapper driverMapper;

    @Autowired
    private AutoDnaMapper autoDnaMapper;

    @Autowired
    private ExperienceMapper experienceMapper;

    @Autowired
    private VehicleEvolutionMapper vehicleEvolutionMapper;

    @Autowired
    private VehicleLegacyMapper vehicleLegacyMapper;

    @Transactional(readOnly = true)
    public List<VehicleDto> getAllVehicles() {
        return vehicleRepository.findAll().stream()
                .map(vehicleMapper::toDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public VehicleDto getVehicleByVin(String vin) {
        Vehicle vehicle = vehicleRepository.findById(vin)
                .orElseThrow(() -> new ResourceNotFoundException("Vehicle not found with VIN: " + vin));
        return vehicleMapper.toDto(vehicle);
    }

    @Transactional
    public VehicleDto createVehicle(VehicleDto vehicleDto) {
        if (vehicleRepository.existsById(vehicleDto.getVin())) {
            throw new IllegalArgumentException("Vehicle with VIN " + vehicleDto.getVin() + " already exists.");
        }
        Vehicle vehicle = vehicleMapper.toEntity(vehicleDto);
        vehicle.setLastConnected(LocalDateTime.now());
        Vehicle saved = vehicleRepository.save(vehicle);
        return vehicleMapper.toDto(saved);
    }

    @Transactional
    public VehicleDto assignDriverToVehicle(String vin, Long driverId) {
        Vehicle vehicle = vehicleRepository.findById(vin)
                .orElseThrow(() -> new ResourceNotFoundException("Vehicle not found with VIN: " + vin));

        Driver driver = driverRepository.findById(driverId)
                .orElseThrow(() -> new ResourceNotFoundException("Driver not found with ID: " + driverId));

        vehicle.setActiveDriver(driver);
        Vehicle saved = vehicleRepository.save(vehicle);
        return vehicleMapper.toDto(saved);
    }

    @Transactional
    public DriverDto createDriver(DriverDto driverDto) {
        if (driverRepository.findByLicenseNumber(driverDto.getLicenseNumber()).isPresent()) {
            throw new IllegalArgumentException("Driver with license number " + driverDto.getLicenseNumber() + " already exists.");
        }
        Driver driver = driverMapper.toEntity(driverDto);
        driver.setCreatedAt(LocalDateTime.now());
        Driver saved = driverRepository.save(driver);
        return driverMapper.toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<DriverDto> getAllDrivers() {
        return driverRepository.findAll().stream()
                .map(driverMapper::toDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public AutoDnaDto getAutoDnaByVin(String vin) {
        // 1. Fetch core AutoDNA metadata
        AutoDNA dna = autoDnaRepository.findById(vin).orElseGet(() -> {
            AutoDNA newDna = AutoDNA.builder()
                    .vin(vin)
                    .overallScore(100.0)
                    .totalMileage(0.0)
                    .totalEvents(0)
                    .wearIndexTire(0.0)
                    .wearIndexBrakes(0.0)
                    .maintenanceStatus("GOOD")
                    .evolutionMilestonesJson("[]")
                    .updatedAt(LocalDateTime.now())
                    .build();
            return autoDnaRepository.save(newDna);
        });

        AutoDnaDto dto = autoDnaMapper.toDto(dna);

        // 2. Fetch experience timeline
        List<Experience> experiences = experienceRepository.findByVinOrderByTimestampDesc(vin);
        dto.setExperienceTimeline(experiences.stream()
                .map(experienceMapper::toDto)
                .collect(Collectors.toList()));

        // 3. Fetch experience graph edges & build nodes dynamically
        List<ExperienceGraph> graphEdges = experienceGraphRepository.findByVin(vin);
        List<GraphEdgeDto> edgeDtos = new ArrayList<>();
        Set<String> uniqueNodeIds = new LinkedHashSet<>();

        for (ExperienceGraph edge : graphEdges) {
            edgeDtos.add(GraphEdgeDto.builder()
                    .id(edge.getId().toString())
                    .source(edge.getSourceNodeId())
                    .target(edge.getTargetNodeId())
                    .label(edge.getEdgeType())
                    .animated(true)
                    .build());
            uniqueNodeIds.add(edge.getSourceNodeId());
            uniqueNodeIds.add(edge.getTargetNodeId());
        }

        List<GraphNodeDto> nodeDtos = new ArrayList<>();
        int sourceIndex = 0;
        int targetIndex = 0;

        for (String nodeId : uniqueNodeIds) {
            String nodeType = "default";
            Map<String, Double> pos = new HashMap<>();
            
            // Format labels cleanly depending on if they are telemetry/events or experiences
            String labelName = nodeId;
            if (nodeId.contains(":")) {
                labelName = nodeId.split(":")[1].replace("_", " ");
            }

            if (nodeId.startsWith("EVENT:") || nodeId.startsWith("TELEMETRY:") || nodeId.startsWith("WEATHER:")) {
                nodeType = "input";
                pos.put("x", 100.0);
                pos.put("y", 50.0 + (sourceIndex * 80.0));
                sourceIndex++;
            } else if (nodeId.startsWith("EXPERIENCE:")) {
                nodeType = "output";
                pos.put("x", 450.0);
                pos.put("y", 100.0 + (targetIndex * 120.0));
                targetIndex++;
            } else {
                pos.put("x", 250.0);
                pos.put("y", 150.0);
            }

            nodeDtos.add(GraphNodeDto.builder()
                    .id(nodeId)
                    .type(nodeType)
                    .data(Map.of("label", labelName))
                    .position(pos)
                    .build());
        }

        dto.setGraphNodes(nodeDtos);
        dto.setGraphEdges(edgeDtos);

        // 4. Fetch evolution log
        List<VehicleEvolution> evolution = vehicleEvolutionRepository.findByVin(vin);
        dto.setVehicleEvolution(evolution.stream()
                .map(vehicleEvolutionMapper::toDto)
                .collect(Collectors.toList()));

        // 5. Fetch vehicle legacy data
        Optional<VehicleLegacy> legacyOpt = vehicleLegacyRepository.findByVin(vin);
        if (legacyOpt.isPresent()) {
            dto.setVehicleLegacy(vehicleLegacyMapper.toDto(legacyOpt.get()));
        } else {
            // Provide default placeholder legacy
            dto.setVehicleLegacy(VehicleLegacyDto.builder()
                    .vin(vin)
                    .terrainAdaptation("{\"mode\":\"Standard\",\"suspension\":\"Medium\",\"drivetrain\":\"AWD\"}")
                    .batteryBehaviour("{\"health\":\"Optimal\",\"capacityLossRate\":0.001}")
                    .maintenanceKnowledge("{\"criticalBrakeWearLimit\":80.0,\"tirePressureThreshold\":28.0}")
                    .updateTimestamp(LocalDateTime.now())
                    .build());
        }

        return dto;
    }
}
