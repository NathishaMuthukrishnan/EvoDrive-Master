package com.evodrive.api.controller;

import com.evodrive.api.dto.AutoDnaDto;
import com.evodrive.api.dto.VehicleEvolutionDto;
import com.evodrive.api.service.VehicleService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/evolution")
@Tag(name = "Evolution Interface", description = "Endpoints to track version milestones and learned capacities.")
@CrossOrigin(origins = "*")
public class EvolutionController {

    @Autowired
    private VehicleService vehicleService;

    @GetMapping("/{vin}")
    @Operation(summary = "Get vehicle evolution baseline versions", description = "Retrieves all versions release snapshots for a vehicle's intelligence upgrades.")
    public ResponseEntity<List<VehicleEvolutionDto>> getVehicleEvolution(@PathVariable String vin) {
        AutoDnaDto autodna = vehicleService.getAutoDnaByVin(vin);
        return ResponseEntity.ok(autodna.getVehicleEvolution());
    }
}
