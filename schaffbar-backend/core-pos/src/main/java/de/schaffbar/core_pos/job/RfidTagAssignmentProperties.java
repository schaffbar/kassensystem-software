package de.schaffbar.core_pos.job;

import java.time.Duration;

import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

// application.rfid-tag-assignment in application.yaml – @Validated: without a value the backend does not start
@Validated
@ConfigurationProperties("application.rfid-tag-assignment")
public record RfidTagAssignmentProperties(@NotNull Duration waitingTimeout) {}
