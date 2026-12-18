package com.evodrive.api.repository;

import com.evodrive.api.entity.VehicleEvolution;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface VehicleEvolutionRepository extends JpaRepository<VehicleEvolution, Long> {
    List<VehicleEvolution> findByVinOrderByReleaseTimestampDesc(String vin);
    List<VehicleEvolution> findByVin(String vin);
}
