package com.evodrive.api.repository;

import com.evodrive.api.entity.Experience;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ExperienceRepository extends JpaRepository<Experience, Long> {
    List<Experience> findByVinOrderByTimestampDesc(String vin);
}
