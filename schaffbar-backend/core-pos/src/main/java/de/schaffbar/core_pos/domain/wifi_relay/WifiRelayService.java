package de.schaffbar.core_pos.domain.wifi_relay;

import static org.apache.commons.lang3.BooleanUtils.isFalse;

import java.util.List;
import java.util.Optional;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.validation.annotation.Validated;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.CreateWifiRelayCommand;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.UpdateWifiRelayCommand;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayViews.WifiRelayView;
import de.schaffbar.core_pos.shared.cqrs.Command;
import de.schaffbar.core_pos.shared.cqrs.Query;
import de.schaffbar.core_pos.shared.event.SchaffbarEvent;
import de.schaffbar.core_pos.shared.event.outbox.OutboxEventStore;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.WifiRelayIpAddressAlreadyUsedException;
import de.schaffbar.core_pos.shared.id.IpAddress;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

@Slf4j
@Service
@Validated
@RequiredArgsConstructor
public class WifiRelayService {

    private final @NonNull WifiRelayRepository wifiRelayRepository;

    private final @NonNull OutboxEventStore outboxEventStore;

    // ------------------------------------------------------------------------
    // query

    @Query
    public List<WifiRelayView> getWifiRelays() {
        return this.wifiRelayRepository.findAll().stream() //
                .map(WifiRelayViews.MAPPER::toWifiRelayView) //
                .toList();
    }

    @Query
    public Optional<WifiRelayView> getWifiRelay(@NotNull @Valid WifiRelayId id) {
        return this.wifiRelayRepository.findById(id.getValue()) //
                .map(WifiRelayViews.MAPPER::toWifiRelayView);
    }

    // ------------------------------------------------------------------------
    // command

    @Command
    public WifiRelayId createWifiRelay(@NotNull @Valid CreateWifiRelayCommand command) {
        ensureIpAddressUnused(command.ipAddress());

        WifiRelay wifiRelay = WifiRelay.of(command);
        WifiRelay savedWifiRelay = this.wifiRelayRepository.save(wifiRelay);
        List<SchaffbarEvent> events = List.of(WifiRelayEventFactory.wifiRelayCreated(savedWifiRelay));

        this.outboxEventStore.save(events);

        log.info("Created WLAN relay with id {} and published events {}", savedWifiRelay.getId(), events);

        return savedWifiRelay.getId();
    }

    @Command
    public void updateWifiRelay(@NotNull @Valid UpdateWifiRelayCommand command) {
        WifiRelay wifiRelay = this.wifiRelayRepository.findById(command.id().getValue()) //
                .orElseThrow(() -> ResourceNotFoundException.wifiRelay(command.id()));
        ensureIpAddressUnused(command.ipAddress(), command.id());

        List<SchaffbarEvent> events = wifiRelay.update(command);

        this.outboxEventStore.save(events);

        log.info("Updated WLAN relay with id {} and published events {}", command.id(), events);
    }

    // switchedOff: whether the relay confirmed the off command before (WR-8) – false for a delete without switching off
    @Command
    public void deleteWifiRelay(@NotNull @Valid WifiRelayId id, boolean switchedOff) {
        WifiRelay wifiRelay = this.wifiRelayRepository.findById(id.getValue()) //
                .orElseThrow(() -> ResourceNotFoundException.wifiRelay(id));

        this.wifiRelayRepository.delete(wifiRelay);
        List<SchaffbarEvent> events = List.of(WifiRelayEventFactory.wifiRelayDeleted(id, switchedOff));

        this.outboxEventStore.save(events);

        log.info("Deleted WLAN relay with id {} and published events {}", id, events);
    }

    // ------------------------------------------------------------------------
    // helper

    // WR-3
    private void ensureIpAddressUnused(IpAddress ipAddress) {
        this.wifiRelayRepository.findByIpAddress(ipAddress) //
                .ifPresent(existing -> throwWifiRelayIpAddressAlreadyUsedException(ipAddress, existing));
    }

    // WR-3 – the relay keeps its own IP address
    private void ensureIpAddressUnused(IpAddress ipAddress, WifiRelayId wifiRelayId) {
        this.wifiRelayRepository.findByIpAddress(ipAddress) //
                .filter(existing -> isFalse(wifiRelayId.sameValueAs(existing.getId()))) //
                .ifPresent(existing -> throwWifiRelayIpAddressAlreadyUsedException(ipAddress, existing));
    }

    private void throwWifiRelayIpAddressAlreadyUsedException(IpAddress ipAddress, WifiRelay existingWifiRelay) {
        throw new WifiRelayIpAddressAlreadyUsedException(ipAddress, existingWifiRelay.getId());
    }

}
