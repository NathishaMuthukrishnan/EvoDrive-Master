package com.evodrive.api.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GraphNodeDto {
    private String id;
    private String type; // e.g. "input", "default", "output"
    private Map<String, Object> data; // e.g. { "label": "Wet Road" }
    private Map<String, Double> position; // e.g. { "x": 100.0, "y": 150.0 }
}
