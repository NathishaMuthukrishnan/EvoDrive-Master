package com.evodrive.api.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "experience_graph")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExperienceGraph {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String vin;

    @Column(name = "source_node_id", nullable = false)
    private String sourceNodeId; // e.g. "EVENT:12" or "RAIN"

    @Column(name = "target_node_id", nullable = false)
    private String targetNodeId; // e.g. "EXPERIENCE:5" or "SLIP_DETECTION"

    @Column(name = "edge_type", nullable = false)
    private String edgeType; // "TRIGGERS", "CAUSES", "INFLUENCES"

    @Column(nullable = false)
    private LocalDateTime timestamp;
}
