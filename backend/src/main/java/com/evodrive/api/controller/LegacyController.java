package com.evodrive.api.controller;

import com.evodrive.api.dto.AutoDnaDto;
import com.evodrive.api.dto.VehicleLegacyDto;
import com.evodrive.api.service.VehicleService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/legacy")
@Tag(name = "Legacy Interface", description = "Endpoints to query permanent vehicle adaptation settings.")
@CrossOrigin(origins = "*")
public class LegacyController {

    @Autowired
    private VehicleService vehicleService;

    @GetMapping("/{vin}")
    @Operation(summary = "Get vehicle legacy by VIN", description = "Retrieves ownership-independent terrain models, state of health profiles, and calibration matrices.")
    public ResponseEntity<VehicleLegacyDto> getVehicleLegacy(@PathVariable String vin) {
        AutoDnaDto autodna = vehicleService.getAutoDnaByVin(vin);
        return ResponseEntity.ok(autodna.getVehicleLegacy());
    }
}
