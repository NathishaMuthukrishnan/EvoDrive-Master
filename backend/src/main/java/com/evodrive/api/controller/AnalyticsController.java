package com.evodrive.api.controller;

import com.evodrive.api.service.AnalyticsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/analytics")
@Tag(name = "Analytics Interface", description = "Endpoints to fetch aggregated fleet metrics and safety insights.")
@CrossOrigin(origins = "*")
public class AnalyticsController {

    @Autowired
    private AnalyticsService analyticsService;

    @GetMapping("/fleet")
    @Operation(summary = "Get fleet-wide analytics", description = "Returns aggregated statistics, total experiences, and driver DNA distributions.")
    public ResponseEntity<Map<String, Object>> getFleetAnalytics() {
        Map<String, Object> stats = analyticsService.getFleetAnalytics();
        return ResponseEntity.ok(stats);
    }
}
