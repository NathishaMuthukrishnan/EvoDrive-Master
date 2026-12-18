package com.evodrive.api.repository;

import com.evodrive.api.entity.AutoDNA;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AutoDNARepository extends JpaRepository<AutoDNA, String> {
}
