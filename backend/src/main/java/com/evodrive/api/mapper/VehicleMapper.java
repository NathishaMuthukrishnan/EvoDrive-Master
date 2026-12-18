package com.evodrive.api.mapper;

import com.evodrive.api.dto.VehicleDto;
import com.evodrive.api.entity.Vehicle;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", uses = {DriverMapper.class})
public interface VehicleMapper {
    VehicleDto toDto(Vehicle vehicle);
    Vehicle toEntity(VehicleDto vehicleDto);
}
