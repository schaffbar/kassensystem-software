package de.schaffbar.core_pos.read_facade;

import java.time.Instant;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.Builder;
import org.springframework.validation.annotation.Validated;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayState;

public interface WifiRelayStateViews {

    @Builder
    @Validated
    record WifiRelayStateView( //
            @NotNull WifiRelayState state, //
            @NotNull Instant queriedAt //
    ) {}

    @Builder
    @Validated
    record WifiRelayConnectionTestView( //
            @NotNull WifiRelayState state, //
            @PositiveOrZero Long responseTimeInMillis, // null exactly when the relay does not answer (UNREACHABLE)
            @NotNull Instant testedAt //
    ) {}

}
