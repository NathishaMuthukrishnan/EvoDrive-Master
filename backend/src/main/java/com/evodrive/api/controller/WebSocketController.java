package com.evodrive.api.controller;

import com.evodrive.api.dto.TelemetryDto;
import com.evodrive.api.service.TelemetryService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.stereotype.Controller;

@Controller
@Slf4j
public class WebSocketController {

    @Autowired
    private TelemetryService telemetryService;

    @MessageMapping("/telemetry")
    public void receiveTelemetry(TelemetryDto telemetryDto) {
        try {
            log.debug("Received telemetry over WS: VIN={}, Speed={}", telemetryDto.getVin(), telemetryDto.getSpeed());
            telemetryService.ingestTelemetry(telemetryDto);
        } catch (Exception e) {
            log.error("Failed to ingest telemetry over WebSocket from vehicle VIN: {}", 
                    telemetryDto != null ? telemetryDto.getVin() : "UNKNOWN", e);
        }
    }
}
