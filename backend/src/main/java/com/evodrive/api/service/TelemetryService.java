package com.evodrive.api.service;

import com.evodrive.api.analytics.EventDetectionEngine;
import com.evodrive.api.dto.TelemetryDto;
import com.evodrive.api.entity.DrivingEvent;
import com.evodrive.api.entity.Telemetry;
import com.evodrive.api.entity.Vehicle;
import com.evodrive.api.experience.ExperienceEngine;
import com.evodrive.api.mapper.EventMapper;
import com.evodrive.api.mapper.TelemetryMapper;
import com.evodrive.api.repository.DrivingEventRepository;
import com.evodrive.api.repository.TelemetryRepository;
import com.evodrive.api.repository.VehicleRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@Slf4j
public class TelemetryService {

    @Autowired
    private TelemetryRepository telemetryRepository;

    @Autowired
    private VehicleRepository vehicleRepository;

    @Autowired
    private DrivingEventRepository eventRepository;

    @Autowired
    private EventDetectionEngine eventDetectionEngine;

    @Autowired
    private ExperienceEngine experienceEngine;

    @Autowired
    private TelemetryMapper telemetryMapper;

    @Autowired
    private EventMapper eventMapper;

    @Autowired
    private SimpMessagingTemplate messagingTemplate;

    @Transactional
    public TelemetryDto ingestTelemetry(TelemetryDto dto) {
        String vin = dto.getVin();
        
        Telemetry telemetry = telemetryMapper.toEntity(dto);
        if (telemetry.getTimestamp() == null) {
            telemetry.setTimestamp(LocalDateTime.now());
        }

        Vehicle vehicle = vehicleRepository.findById(vin)
                .orElseThrow(() -> new IllegalArgumentException("Vehicle with VIN " + vin + " does not exist. Please register the vehicle first."));

        vehicle.setLastConnected(telemetry.getTimestamp());
        if (telemetry.getSpeed() != null) {
            double deltaMileage = telemetry.getSpeed() / 3600.0; // speed km/h / 3600s
            vehicle.setMileage(vehicle.getMileage() + deltaMileage);
            vehicle.setTotalHours(vehicle.getTotalHours() + (1.0 / 3600.0));
        }
        vehicleRepository.save(vehicle);

        List<DrivingEvent> detectedEvents = eventDetectionEngine.detectEvents(telemetry);

        Telemetry savedTelemetry = telemetryRepository.save(telemetry);

        for (DrivingEvent event : detectedEvents) {
            eventRepository.save(event);
            log.info("Driving Event Detected: {} on VIN {}", event.getEventType(), vin);
        }

        experienceEngine.processTelemetryAndEvents(savedTelemetry, detectedEvents);

        broadcastToSockets(vin, savedTelemetry, detectedEvents);

        return telemetryMapper.toDto(savedTelemetry);
    }

    private void broadcastToSockets(String vin, Telemetry telemetry, List<DrivingEvent> events) {
        try {
            TelemetryDto telemetryDto = telemetryMapper.toDto(telemetry);
            messagingTemplate.convertAndSend("/topic/telemetry/" + vin, telemetryDto);
            
            if (!events.isEmpty()) {
                messagingTemplate.convertAndSend("/topic/events/" + vin, 
                        events.stream().map(eventMapper::toDto).collect(Collectors.toList()));
            }
        } catch (Exception e) {
            log.error("Failed to broadcast telemetry/event updates over WebSocket for VIN: {}", vin, e);
        }
    }

    @Transactional(readOnly = true)
    public TelemetryDto getLatestTelemetry(String vin) {
        return telemetryRepository.findByVinOrderByTimestampDesc(vin).stream()
                .findFirst()
                .map(telemetryMapper::toDto)
                .orElse(null);
    }
}
