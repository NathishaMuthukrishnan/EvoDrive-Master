package com.evodrive.api.mapper;

import com.evodrive.api.dto.DriverDto;
import com.evodrive.api.entity.Driver;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface DriverMapper {
    DriverDto toDto(Driver driver);
    Driver toEntity(DriverDto driverDto);
}
