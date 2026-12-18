package com.evodrive.api.mapper;

import com.evodrive.api.dto.DriverDnaDto;
import com.evodrive.api.entity.DriverDNA;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface DriverDnaMapper {
    DriverDnaDto toDto(DriverDNA driverDNA);
    DriverDNA toEntity(DriverDnaDto driverDnaDto);
}
