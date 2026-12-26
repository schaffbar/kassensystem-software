package de.schaffbar.core_pos.read_facade;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.validation.annotation.Validated;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayService;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayViews.WifiRelayView;
import de.schaffbar.core_pos.read_facade.WifiRelayStateViews.WifiRelayConnectionTestView;
import de.schaffbar.core_pos.read_facade.WifiRelayStateViews.WifiRelayStateView;
import de.schaffbar.core_pos.rest.client.WifiRelayClient;
import de.schaffbar.core_pos.rest.client.WifiRelayClient.WifiRelayAnswer;
import de.schaffbar.core_pos.shared.cqrs.Query;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

@Service
@Validated
@RequiredArgsConstructor
public class WifiRelayReadFacade {

    private final @NonNull WifiRelayService wifiRelayService;

    private final @NonNull WifiRelayClient wifiRelayClient;

    @Query
    public List<WifiRelayView> getWifiRelays() {
        return this.wifiRelayService.getWifiRelays();
    }

    @Query
    public Optional<WifiRelayView> getWifiRelay(@NotNull @Valid WifiRelayId wifiRelayId) {
        return this.wifiRelayService.getWifiRelay(wifiRelayId);
    }

    @Query
    public Optional<WifiRelayStateView> getWifiRelayState(@NotNull @Valid WifiRelayId wifiRelayId) {
        Instant queriedAt = Instant.now();

        return this.wifiRelayService.getWifiRelay(wifiRelayId) //
                .map(wifiRelay -> toWifiRelayStateView(this.wifiRelayClient.getState(wifiRelay), queriedAt));
    }

    @Query
    public Optional<WifiRelayConnectionTestView> getWifiRelayConnectionTest(@NotNull @Valid WifiRelayId wifiRelayId) {
        Instant testedAt = Instant.now();

        return this.wifiRelayService.getWifiRelay(wifiRelayId) //
                .map(wifiRelay -> toWifiRelayConnectionTestView(this.wifiRelayClient.getState(wifiRelay), testedAt));
    }

    // ------------------------------------------------------------------------
    // helper

    private WifiRelayStateView toWifiRelayStateView(WifiRelayAnswer answer, Instant queriedAt) {
        return WifiRelayStateView.builder() //
                .state(answer.state()) //
                .queriedAt(queriedAt) //
                .build();
    }

    private WifiRelayConnectionTestView toWifiRelayConnectionTestView(WifiRelayAnswer answer, Instant testedAt) {
        return WifiRelayConnectionTestView.builder() //
                .state(answer.state()) //
                .responseTimeInMillis(answer.responseTimeInMillis()) //
                .testedAt(testedAt) //
                .build();
    }

}
