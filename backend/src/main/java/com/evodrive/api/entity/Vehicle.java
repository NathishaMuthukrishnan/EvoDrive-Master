package com.evodrive.api.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "vehicles")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Vehicle {

    @Id
    @Column(length = 17, nullable = false)
    private String vin; // 17-character VIN as primary key

    @Column(nullable = false)
    private String model;

    @Column(name = "manufacture_year", nullable = false)
    private Integer manufactureYear;

    @Column(nullable = false)
    private String status; // ACTIVE, MAINTENANCE, OFFLINE

    @Column
    private String type; // EV, PHEV, FCEV


    @Column(nullable = false)
    private Double mileage; // In Kilometers

    @Column(name = "total_hours", nullable = false)
    private Double totalHours;

    @Column(name = "last_connected")
    private LocalDateTime lastConnected;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "active_driver_id")
    private Driver activeDriver;
}
