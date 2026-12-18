package com.evodrive.api.controller;

import com.evodrive.api.dto.TelemetryDto;
import com.evodrive.api.service.TelemetryService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/telemetry")
@CrossOrigin(origins = "*")
public class TelemetryController {

    @Autowired
    private TelemetryService telemetryService;

    @PostMapping
    public ResponseEntity<TelemetryDto> ingestTelemetry(@Valid @RequestBody TelemetryDto telemetryDto) {
        TelemetryDto saved = telemetryService.ingestTelemetry(telemetryDto);
        return ResponseEntity.ok(saved);
    }

    @GetMapping("/{vin}/latest")
    public ResponseEntity<TelemetryDto> getLatestTelemetry(@PathVariable String vin) {
        TelemetryDto latest = telemetryService.getLatestTelemetry(vin);
        if (latest == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(latest);
    }
}
