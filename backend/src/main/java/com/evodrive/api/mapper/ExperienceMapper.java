package com.evodrive.api.mapper;

import com.evodrive.api.dto.ExperienceDto;
import com.evodrive.api.entity.Experience;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface ExperienceMapper {
    ExperienceDto toDto(Experience experience);
    Experience toEntity(ExperienceDto experienceDto);
}
