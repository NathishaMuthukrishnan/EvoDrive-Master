package com.evodrive.api.service;

import com.evodrive.api.dto.AutoDnaDto;
import com.evodrive.api.dto.EventDto;
import com.evodrive.api.dto.ExperienceDto;
import com.evodrive.api.entity.AutoDNA;
import com.evodrive.api.exception.ResourceNotFoundException;
import com.evodrive.api.mapper.AutoDnaMapper;
import com.evodrive.api.mapper.EventMapper;
import com.evodrive.api.mapper.ExperienceMapper;
import com.evodrive.api.repository.AutoDNARepository;
import com.evodrive.api.repository.DrivingEventRepository;
import com.evodrive.api.repository.ExperienceRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class AutoDNAService {

    @Autowired
    private AutoDNARepository autoDnaRepository;

    @Autowired
    private ExperienceRepository experienceRepository;

    @Autowired
    private DrivingEventRepository eventRepository;

    @Autowired
    private AutoDnaMapper autoDnaMapper;

    @Autowired
    private ExperienceMapper experienceMapper;

    @Autowired
    private EventMapper eventMapper;

    @Transactional(readOnly = true)
    public AutoDnaDto getAutoDNA(String vin) {
        AutoDNA dna = autoDnaRepository.findById(vin)
                .orElseThrow(() -> new ResourceNotFoundException("AutoDNA profile not found for VIN: " + vin));
        return autoDnaMapper.toDto(dna);
    }

    @Transactional(readOnly = true)
    public List<ExperienceDto> getExperiences(String vin) {
        return experienceRepository.findByVinOrderByTimestampDesc(vin).stream()
                .map(experienceMapper::toDto)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<EventDto> getEvents(String vin) {
        return eventRepository.findByVinOrderByTimestampDesc(vin).stream()
                .map(eventMapper::toDto)
                .collect(Collectors.toList());
    }
}
