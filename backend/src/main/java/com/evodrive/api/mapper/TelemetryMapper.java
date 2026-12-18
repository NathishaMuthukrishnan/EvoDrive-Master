package com.evodrive.api.mapper;

import com.evodrive.api.dto.TelemetryDto;
import com.evodrive.api.entity.Telemetry;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface TelemetryMapper {
    TelemetryDto toDto(Telemetry telemetry);
    Telemetry toEntity(TelemetryDto telemetryDto);
}
