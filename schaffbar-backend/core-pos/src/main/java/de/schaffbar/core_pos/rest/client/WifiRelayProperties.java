package de.schaffbar.core_pos.rest.client;

import java.time.Duration;

import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties("application.rest.client.wifi-relay")
public record WifiRelayProperties( //
        @NotNull Duration connectTimeout, //
        @NotNull Duration readTimeout //
) {}
