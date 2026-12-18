package com.evodrive.api.config;

import com.evodrive.api.entity.Role;
import com.evodrive.api.entity.User;
import com.evodrive.api.entity.Vehicle;
import com.evodrive.api.entity.Driver;
import com.evodrive.api.repository.UserRepository;
import com.evodrive.api.repository.VehicleRepository;
import com.evodrive.api.repository.DriverRepository;
import com.evodrive.api.repository.ExperienceGraphRepository;
import com.evodrive.api.entity.ExperienceGraph;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

@Component
public class DataInitializer implements CommandLineRunner {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private VehicleRepository vehicleRepository;

    @Autowired
    private DriverRepository driverRepository;

    @Autowired
    private ExperienceGraphRepository experienceGraphRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) throws Exception {
        // Defensive migration: ensure existing vehicles have a type set if it is null
        vehicleRepository.findAll().forEach(v -> {
            if (v.getType() == null) {
                v.setType("EV");
                vehicleRepository.save(v);
            }
        });

        if (userRepository.count() == 0) {
            User admin = User.builder()
                    .username("admin")
                    .email("admin@evodrive.com")
                    .password(passwordEncoder.encode("admin123"))
                    .role(Role.ROLE_ADMIN)
                    .build();
            userRepository.save(admin);
            System.out.println("=================================================");
            System.out.println("Default admin user created: admin / admin123");
            System.out.println("=================================================");
        }

        if (vehicleRepository.count() == 0) {
            Driver driver = Driver.builder()
                    .name("Rahul Sharma")
                    .licenseNumber("DL-1420180009999")
                    .status("ACTIVE")
                    .createdAt(LocalDateTime.now())
                    .build();
            driver = driverRepository.save(driver);

            Vehicle vehicle = Vehicle.builder()
                    .vin("TATAEVODRIVE0001")
                    .model("Avinya Concept EV")
                    .manufactureYear(2025)
                    .status("ACTIVE")
                    .type("EV")
                    .mileage(0.0)
                    .totalHours(0.0)
                    .lastConnected(LocalDateTime.now())
                    .activeDriver(driver)
                    .build();
            vehicleRepository.save(vehicle);
            System.out.println("=================================================");
            System.out.println("Default vehicle registered: TATAEVODRIVE0001");
            System.out.println("Default driver registered: Rahul Sharma");
            System.out.println("=================================================");
        }

        if (experienceGraphRepository.count() == 0) {
            experienceGraphRepository.save(ExperienceGraph.builder()
                    .vin("TATAEVODRIVE0001")
                    .sourceNodeId("TELEMETRY:SMOOTH_SPEED")
                    .targetNodeId("EXPERIENCE:ECO_CRUISE")
                    .edgeType("INFLUENCES")
                    .timestamp(LocalDateTime.now())
                    .build());
            System.out.println("=================================================");
            System.out.println("Default experience graph edges seeded successfully!");
            System.out.println("=================================================");
        }
    }

}
