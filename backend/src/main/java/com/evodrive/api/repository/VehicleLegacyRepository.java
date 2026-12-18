package com.evodrive.api.repository;

import com.evodrive.api.entity.VehicleLegacy;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface VehicleLegacyRepository extends JpaRepository<VehicleLegacy, Long> {
    Optional<VehicleLegacy> findByVin(String vin);
}
