package com.evodrive.api.mapper;

import com.evodrive.api.dto.VehicleEvolutionDto;
import com.evodrive.api.entity.VehicleEvolution;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface VehicleEvolutionMapper {
    VehicleEvolutionDto toDto(VehicleEvolution vehicleEvolution);
    VehicleEvolution toEntity(VehicleEvolutionDto vehicleEvolutionDto);
}
