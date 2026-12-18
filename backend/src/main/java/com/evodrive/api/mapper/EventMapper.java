package com.evodrive.api.mapper;

import com.evodrive.api.dto.EventDto;
import com.evodrive.api.entity.DrivingEvent;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface EventMapper {
    EventDto toDto(DrivingEvent drivingEvent);
    DrivingEvent toEntity(EventDto eventDto);
}
