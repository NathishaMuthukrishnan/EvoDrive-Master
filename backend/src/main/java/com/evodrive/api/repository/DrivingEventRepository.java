package com.evodrive.api.repository;

import com.evodrive.api.entity.DrivingEvent;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface DrivingEventRepository extends JpaRepository<DrivingEvent, Long> {
    List<DrivingEvent> findByVinOrderByTimestampDesc(String vin);
    List<DrivingEvent> findByVinOrderByTimestampDesc(String vin, Pageable pageable);
    List<DrivingEvent> findByVinAndTimestampAfterOrderByTimestampAsc(String vin, LocalDateTime timestamp);
    long countBySeverity(String severity);
}

