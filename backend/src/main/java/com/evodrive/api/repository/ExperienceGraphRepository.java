package com.evodrive.api.repository;

import com.evodrive.api.entity.ExperienceGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ExperienceGraphRepository extends JpaRepository<ExperienceGraph, Long> {
    List<ExperienceGraph> findByVin(String vin);
    boolean existsByVinAndSourceNodeIdAndTargetNodeId(String vin, String sourceNodeId, String targetNodeId);
}
