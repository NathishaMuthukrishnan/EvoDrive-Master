package com.evodrive.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VehicleDto {

    @NotBlank(message = "VIN is required")
    @Size(min = 17, max = 17, message = "VIN must be exactly 17 characters")
    private String vin;

    @NotBlank(message = "Model is required")
    private String model;

    @NotNull(message = "Manufacture year is required")
    private Integer manufactureYear;

    @NotBlank(message = "Status is required")
    private String status; // ACTIVE, MAINTENANCE, OFFLINE

    private String type;


    @NotNull(message = "Mileage is required")
    private Double mileage;

    @NotNull(message = "Total hours is required")
    private Double totalHours;

    private LocalDateTime lastConnected;

    private DriverDto activeDriver;
}
