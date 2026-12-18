package com.evodrive.api.controller;

import com.evodrive.api.dto.DriverDnaDto;
import com.evodrive.api.entity.Driver;
import com.evodrive.api.service.DriverService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/drivers")
@Tag(name = "Driver Interface", description = "Endpoints to create driver profiles and assess driving behavior (Driver DNA).")
@CrossOrigin(origins = "*")
public class DriverController {

    @Autowired
    private DriverService driverService;

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'FLEET_MANAGER')")
    @Operation(summary = "Create driver profile", description = "Registers a new driver license record in the system.")
    public ResponseEntity<Driver> createDriver(@Valid @RequestBody Driver driver) {
        Driver created = driverService.createDriver(driver);
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    @GetMapping
    @Operation(summary = "Get all driver profiles", description = "Retrieves all registered driver records.")
    public ResponseEntity<List<Driver>> getAllDrivers() {
        List<Driver> drivers = driverService.getAllDrivers();
        return ResponseEntity.ok(drivers);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get driver by ID", description = "Retrieves profile detail for a single driver.")
    public ResponseEntity<Driver> getDriverById(@PathVariable Long id) {
        Driver driver = driverService.getDriverById(id);
        return ResponseEntity.ok(driver);
    }

    @GetMapping("/license/{licenseNumber}/dna")
    @Operation(summary = "Get Driver DNA by license number", description = "Retrieves historical behavioral profiling (Eco Score, Aggressive Score, Profile Type).")
    public ResponseEntity<DriverDnaDto> getDriverDna(@PathVariable String licenseNumber) {
        DriverDnaDto dna = driverService.getDriverDna(licenseNumber);
        return ResponseEntity.ok(dna);
    }

    @PostMapping("/license/{licenseNumber}/evaluate")
    @Operation(summary = "Re-evaluate Driver DNA", description = "Evaluates recent vehicle telemetry to update Driver DNA categorization clustering.")
    public ResponseEntity<DriverDnaDto> evaluateDriverDna(@PathVariable String licenseNumber, @RequestParam String vin) {
        DriverDnaDto dna = driverService.evaluateDriverDna(vin, licenseNumber);
        return ResponseEntity.ok(dna);
    }
}
