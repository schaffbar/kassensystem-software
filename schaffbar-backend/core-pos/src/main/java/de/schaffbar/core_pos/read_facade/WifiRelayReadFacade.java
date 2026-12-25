package de.schaffbar.core_pos.read_facade;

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
import de.schaffbar.core_pos.shared.cqrs.Query;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

@Service
@Validated
@RequiredArgsConstructor
public class WifiRelayReadFacade {

    private final @NonNull WifiRelayService wifiRelayService;

    @Query
    public List<WifiRelayView> getWifiRelays() {
        return this.wifiRelayService.getWifiRelays();
    }

    @Query
    public Optional<WifiRelayView> getWifiRelay(@NotNull @Valid WifiRelayId wifiRelayId) {
        return this.wifiRelayService.getWifiRelay(wifiRelayId);
    }

}
