package com.evodrive.api.mapper;

import com.evodrive.api.dto.AutoDnaDto;
import com.evodrive.api.entity.AutoDNA;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface AutoDnaMapper {
    AutoDnaDto toDto(AutoDNA autoDna);
    AutoDNA toEntity(AutoDnaDto autoDnaDto);
}
