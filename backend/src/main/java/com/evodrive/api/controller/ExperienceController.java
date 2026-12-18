package com.evodrive.api.controller;

import com.evodrive.api.dto.AutoDnaDto;
import com.evodrive.api.dto.ExperienceDto;
import com.evodrive.api.dto.GraphEdgeDto;
import com.evodrive.api.dto.GraphNodeDto;
import com.evodrive.api.service.VehicleService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/experiences")
@Tag(name = "Experience Interface", description = "Endpoints to query synthesized vehicle experiences and experience graphs.")
@CrossOrigin(origins = "*")
public class ExperienceController {

    @Autowired
    private VehicleService vehicleService;

    @GetMapping("/{vin}")
    @Operation(summary = "Get experience timeline", description = "Fetches a chronologically sorted list of experiences learned by the vehicle.")
    public ResponseEntity<List<ExperienceDto>> getExperiences(@PathVariable String vin) {
        AutoDnaDto autodna = vehicleService.getAutoDnaByVin(vin);
        return ResponseEntity.ok(autodna.getExperienceTimeline());
    }

    @GetMapping("/{vin}/graph")
    @Operation(summary = "Get experience graph nodes and edges", description = "Returns nodes and edges formatted for React Flow rendering.")
    public ResponseEntity<Map<String, Object>> getExperienceGraph(@PathVariable String vin) {
        AutoDnaDto autodna = vehicleService.getAutoDnaByVin(vin);
        return ResponseEntity.ok(Map.of(
                "nodes", autodna.getGraphNodes(),
                "edges", autodna.getGraphEdges()
        ));
    }
}
