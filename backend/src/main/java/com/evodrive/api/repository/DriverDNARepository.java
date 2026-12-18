package com.evodrive.api.repository;

import com.evodrive.api.entity.DriverDNA;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface DriverDNARepository extends JpaRepository<DriverDNA, Long> {
    Optional<DriverDNA> findByLicenseNumber(String licenseNumber);
}
