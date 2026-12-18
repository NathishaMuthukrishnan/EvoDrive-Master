package com.evodrive.api.mapper;

import com.evodrive.api.dto.VehicleLegacyDto;
import com.evodrive.api.entity.VehicleLegacy;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface VehicleLegacyMapper {
    VehicleLegacyDto toDto(VehicleLegacy vehicleLegacy);
    VehicleLegacy toEntity(VehicleLegacyDto vehicleLegacyDto);
}
