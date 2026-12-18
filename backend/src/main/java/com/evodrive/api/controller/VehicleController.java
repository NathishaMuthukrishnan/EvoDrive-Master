package com.evodrive.api.controller;

import com.evodrive.api.dto.AutoDnaDto;
import com.evodrive.api.dto.DriverDto;
import com.evodrive.api.dto.EventDto;
import com.evodrive.api.dto.VehicleDto;
import com.evodrive.api.dto.ExperienceDto;
import com.evodrive.api.service.AutoDNAService;
import com.evodrive.api.service.VehicleService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/vehicles")
@CrossOrigin(origins = "*")
public class VehicleController {

    @Autowired
    private VehicleService vehicleService;

    @Autowired
    private AutoDNAService autoDnaService;

    @GetMapping
    public ResponseEntity<List<VehicleDto>> getAllVehicles() {
        return ResponseEntity.ok(vehicleService.getAllVehicles());
    }

    @GetMapping("/{vin}")
    public ResponseEntity<VehicleDto> getVehicleByVin(@PathVariable String vin) {
        return ResponseEntity.ok(vehicleService.getVehicleByVin(vin));
    }

    @PostMapping
    public ResponseEntity<VehicleDto> createVehicle(@Valid @RequestBody VehicleDto vehicleDto) {
        VehicleDto created = vehicleService.createVehicle(vehicleDto);
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    @PostMapping("/{vin}/assign-driver")
    public ResponseEntity<VehicleDto> assignDriverToVehicle(@PathVariable String vin, @RequestParam Long driverId) {
        VehicleDto updated = vehicleService.assignDriverToVehicle(vin, driverId);
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/drivers")
    public ResponseEntity<DriverDto> createDriver(@Valid @RequestBody DriverDto driverDto) {
        DriverDto created = vehicleService.createDriver(driverDto);
        return new ResponseEntity<>(created, HttpStatus.CREATED);
    }

    @GetMapping("/drivers")
    public ResponseEntity<List<DriverDto>> getAllDrivers() {
        return ResponseEntity.ok(vehicleService.getAllDrivers());
    }

    @GetMapping("/{vin}/autodna")
    public ResponseEntity<AutoDnaDto> getAutoDNA(@PathVariable String vin) {
        return ResponseEntity.ok(autoDnaService.getAutoDNA(vin));
    }

    @GetMapping("/{vin}/experiences")
    public ResponseEntity<List<ExperienceDto>> getExperiences(@PathVariable String vin) {
        return ResponseEntity.ok(autoDnaService.getExperiences(vin));
    }

    @GetMapping("/{vin}/events")
    public ResponseEntity<List<EventDto>> getEvents(@PathVariable String vin) {
        return ResponseEntity.ok(autoDnaService.getEvents(vin));
    }
}
