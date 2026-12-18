package com.evodrive.api.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI customOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("EvoDrive – Vehicle Experience Engine API")
                        .version("1.0.0")
                        .description("REST API endpoints for EvoDrive, a production-quality Software Defined Vehicle (SDV) platform. Ingests high-frequency vehicle telemetry, detects driving events, triggers experiences, updates Driver DNA, and builds the AutoDNA profile.")
                        .contact(new Contact()
                                .name("Tata Technologies - EvoDrive Team")
                                .email("support@evodrive.com")))
                .addSecurityItem(new SecurityRequirement().addList("Bearer Authentication"))
                .components(new Components()
                        .addSecuritySchemes("Bearer Authentication", createAPIKeyScheme()));
    }

    private SecurityScheme createAPIKeyScheme() {
        return new SecurityScheme()
                .type(SecurityScheme.Type.HTTP)
                .bearerFormat("JWT")
                .scheme("bearer")
                .description("Enter your JWT token to authorize access to protected resources.");
    }
}
