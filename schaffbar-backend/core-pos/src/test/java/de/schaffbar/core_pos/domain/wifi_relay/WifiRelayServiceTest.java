package de.schaffbar.core_pos.domain.wifi_relay;

import static de.schaffbar.core_pos.builder.CommandBuilder.createWifiRelayCommand;
import static de.schaffbar.core_pos.builder.CommandBuilder.updateWifiRelayCommand;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.CreateWifiRelayCommand;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.UpdateWifiRelayCommand;
import de.schaffbar.core_pos.shared.event.EventType;
import de.schaffbar.core_pos.shared.event.SchaffbarEvent;
import de.schaffbar.core_pos.shared.event.outbox.OutboxEventStore;
import de.schaffbar.core_pos.shared.event.payload.WifiRelayEventPayload.WifiRelayCreatedPayload;
import de.schaffbar.core_pos.shared.event.payload.WifiRelayEventPayload.WifiRelayDeletedPayload;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException.Resource;
import de.schaffbar.core_pos.shared.exception.WifiRelayIpAddressAlreadyUsedException;
import de.schaffbar.core_pos.shared.id.IpAddress;
import de.schaffbar.core_pos.shared.id.WifiRelayId;

@ExtendWith(MockitoExtension.class)
class WifiRelayServiceTest {

    @Mock
    private WifiRelayRepository wifiRelayRepository;

    @Mock
    private OutboxEventStore outboxEventStore;

    @Captor
    private ArgumentCaptor<List<SchaffbarEvent>> events;

    @InjectMocks
    private WifiRelayService wifiRelayService;

    // ------------------------------------------------------------------------
    // createWifiRelay

    @Test
    void createWifiRelay_savesTheRelayAndItsCreatedEvent() {
        // given
        CreateWifiRelayCommand command = createWifiRelayCommand().build();
        givenNoRelayWith(command.ipAddress());
        givenSaveReturnsTheRelay();

        // when
        WifiRelayId wifiRelayId = this.wifiRelayService.createWifiRelay(command);

        // then
        expectSaved();
        WifiRelayCreatedPayload payload = expectSavedEvent(EventType.WIFI_RELAY_CREATED, wifiRelayId) //
                .deserializeAndValidatePayload(WifiRelayCreatedPayload.class);
        assertThat(payload.id()).isEqualTo(wifiRelayId);
        assertThat(payload.type()).isEqualTo(command.type());
        assertThat(payload.ipAddress()).isEqualTo(command.ipAddress());
        assertThat(payload.socketName()).isEqualTo(command.socketName());
    }

    @Test
    void createWifiRelay_rejectsTheIpAddressOfAnotherRelay() {
        // given
        CreateWifiRelayCommand command = createWifiRelayCommand().build();
        WifiRelay other = givenRelayWith(command.ipAddress());

        // when
        Throwable thrown = catchThrowable(() -> this.wifiRelayService.createWifiRelay(command));

        // then
        expectIpAddressAlreadyUsedBy(thrown, other);
        expectNothingSaved();
    }

    // ------------------------------------------------------------------------
    // updateWifiRelay

    @Test
    void updateWifiRelay_changesTheRelayAndSavesTheEvent() {
        // given
        WifiRelay wifiRelay = givenRelay();
        UpdateWifiRelayCommand command = updateWifiRelayCommand(wifiRelay.getId()).build();
        givenNoRelayWith(command.ipAddress());

        // when
        this.wifiRelayService.updateWifiRelay(command);

        // then
        assertThat(wifiRelay.getType()).isEqualTo(command.type());
        assertThat(wifiRelay.getIpAddress()).isEqualTo(command.ipAddress());
        assertThat(wifiRelay.getSocketName()).isEqualTo(command.socketName());
        expectSavedEvent(EventType.WIFI_RELAY_UPDATED, wifiRelay.getId());
    }

    @Test
    void updateWifiRelay_keepsItsOwnIpAddress() {
        // given
        WifiRelay wifiRelay = givenRelay();
        UpdateWifiRelayCommand command = updateWifiRelayCommand(wifiRelay.getId()) //
                .ipAddress(wifiRelay.getIpAddress()) //
                .build();
        givenIpAddressUsedBy(wifiRelay);

        // when
        this.wifiRelayService.updateWifiRelay(command);

        // then
        assertThat(wifiRelay.getType()).isEqualTo(command.type());
        expectSavedEvent(EventType.WIFI_RELAY_UPDATED, wifiRelay.getId());
    }

    @Test
    void updateWifiRelay_rejectsTheIpAddressOfAnotherRelay() {
        // given
        WifiRelay wifiRelay = givenRelay();
        IpAddress unchangedIpAddress = wifiRelay.getIpAddress();
        UpdateWifiRelayCommand command = updateWifiRelayCommand(wifiRelay.getId()).build();
        WifiRelay other = givenRelayWith(command.ipAddress());

        // when
        Throwable thrown = catchThrowable(() -> this.wifiRelayService.updateWifiRelay(command));

        // then
        expectIpAddressAlreadyUsedBy(thrown, other);
        assertThat(wifiRelay.getIpAddress()).isEqualTo(unchangedIpAddress);
        expectNoEvent();
    }

    @Test
    void updateWifiRelay_rejectsAnUnknownRelay() {
        // given
        WifiRelayId unknown = givenUnknownRelay();
        UpdateWifiRelayCommand command = updateWifiRelayCommand(unknown).build();

        // when
        Throwable thrown = catchThrowable(() -> this.wifiRelayService.updateWifiRelay(command));

        // then
        assertThat(thrown) //
                .isInstanceOf(ResourceNotFoundException.class) //
                .hasFieldOrPropertyWithValue("resource", Resource.WIFI_RELAY);
        expectNoEvent();
    }

    // ------------------------------------------------------------------------
    // deleteWifiRelay

    // switchedOff: true after a confirmed switch-off, false for „Trotzdem löschen“ (WR-8)
    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void deleteWifiRelay_deletesTheRelayAndSavesTheEvent(boolean switchedOff) {
        // given
        WifiRelay wifiRelay = givenRelay();

        // when
        this.wifiRelayService.deleteWifiRelay(wifiRelay.getId(), switchedOff);

        // then
        expectDeleted(wifiRelay);
        WifiRelayDeletedPayload payload = expectSavedEvent(EventType.WIFI_RELAY_DELETED, wifiRelay.getId()) //
                .deserializeAndValidatePayload(WifiRelayDeletedPayload.class);
        assertThat(payload.id()).isEqualTo(wifiRelay.getId());
        assertThat(payload.switchedOff()).isEqualTo(switchedOff);
    }

    @Test
    void deleteWifiRelay_rejectsAnUnknownRelay() {
        // given
        WifiRelayId unknown = givenUnknownRelay();

        // when
        Throwable thrown = catchThrowable(() -> this.wifiRelayService.deleteWifiRelay(unknown, true));

        // then
        assertThat(thrown) //
                .isInstanceOf(ResourceNotFoundException.class) //
                .hasFieldOrPropertyWithValue("resource", Resource.WIFI_RELAY);
        expectNothingDeleted();
        expectNoEvent();
    }

    // ------------------------------------------------------------------------
    // given

    private WifiRelay givenRelay() {
        WifiRelay wifiRelay = WifiRelay.of(createWifiRelayCommand().build());
        when(this.wifiRelayRepository.findById(wifiRelay.getId().getValue())).thenReturn(Optional.of(wifiRelay));

        return wifiRelay;
    }

    private WifiRelayId givenUnknownRelay() {
        WifiRelayId unknown = WifiRelayId.random();
        when(this.wifiRelayRepository.findById(unknown.getValue())).thenReturn(Optional.empty());

        return unknown;
    }

    private WifiRelay givenRelayWith(IpAddress ipAddress) {
        WifiRelay other = WifiRelay.of(createWifiRelayCommand().ipAddress(ipAddress).build());
        when(this.wifiRelayRepository.findByIpAddress(ipAddress)).thenReturn(Optional.of(other));

        return other;
    }

    private void givenIpAddressUsedBy(WifiRelay wifiRelay) {
        when(this.wifiRelayRepository.findByIpAddress(wifiRelay.getIpAddress())).thenReturn(Optional.of(wifiRelay));
    }

    private void givenNoRelayWith(IpAddress ipAddress) {
        when(this.wifiRelayRepository.findByIpAddress(ipAddress)).thenReturn(Optional.empty());
    }

    private void givenSaveReturnsTheRelay() {
        when(this.wifiRelayRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
    }

    // ------------------------------------------------------------------------
    // then

    private SchaffbarEvent expectSavedEvent(EventType type, WifiRelayId wifiRelayId) {
        verify(this.outboxEventStore).save(this.events.capture());
        assertThat(this.events.getValue()) //
                .singleElement() //
                .satisfies(event -> {
                    assertThat(event.getType()).isEqualTo(type);
                    assertThat(event.getAggregateId()).isEqualTo(wifiRelayId.getValue().toString());
                });

        return this.events.getValue().getFirst();
    }

    private void expectIpAddressAlreadyUsedBy(Throwable thrown, WifiRelay other) {
        assertThat(thrown) //
                .isInstanceOf(WifiRelayIpAddressAlreadyUsedException.class) //
                .hasFieldOrPropertyWithValue("code", WifiRelayIpAddressAlreadyUsedException.CODE) //
                .hasMessageContaining(other.getId().getValue().toString());
    }

    private void expectSaved() {
        verify(this.wifiRelayRepository).save(any());
    }

    private void expectDeleted(WifiRelay wifiRelay) {
        verify(this.wifiRelayRepository).delete(wifiRelay);
    }

    private void expectNothingDeleted() {
        verify(this.wifiRelayRepository, never()).delete(any());
    }

    private void expectNothingSaved() {
        verify(this.wifiRelayRepository, never()).save(any());
        expectNoEvent();
    }

    private void expectNoEvent() {
        verifyNoInteractions(this.outboxEventStore);
    }

}
