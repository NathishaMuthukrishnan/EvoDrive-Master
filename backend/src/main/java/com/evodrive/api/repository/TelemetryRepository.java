package com.evodrive.api.repository;

import com.evodrive.api.entity.Telemetry;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TelemetryRepository extends JpaRepository<Telemetry, Long> {
    List<Telemetry> findByVinOrderByTimestampDesc(String vin);
    List<Telemetry> findByVinOrderByTimestampDesc(String vin, Pageable pageable);
}
