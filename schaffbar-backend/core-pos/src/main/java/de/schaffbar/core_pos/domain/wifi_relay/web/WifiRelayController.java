package de.schaffbar.core_pos.domain.wifi_relay.web;

import java.net.URI;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.NonNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.CreateWifiRelayCommand;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayCommands.UpdateWifiRelayCommand;
import de.schaffbar.core_pos.domain.wifi_relay.web.WifiRelayApiModel.CreateWifiRelayRequestBody;
import de.schaffbar.core_pos.domain.wifi_relay.web.WifiRelayApiModel.UpdateWifiRelayRequestBody;
import de.schaffbar.core_pos.domain.wifi_relay.web.WifiRelayApiModel.WifiRelayApiDto;
import de.schaffbar.core_pos.domain.wifi_relay.web.WifiRelayApiModel.WifiRelayConnectionTestApiDto;
import de.schaffbar.core_pos.domain.wifi_relay.web.WifiRelayApiModel.WifiRelayStateApiDto;
import de.schaffbar.core_pos.read_facade.WifiRelayReadFacade;
import de.schaffbar.core_pos.shared.exception.ResourceNotFoundException;
import de.schaffbar.core_pos.shared.id.WifiRelayId;
import de.schaffbar.core_pos.use_case.WifiRelayCreate;
import de.schaffbar.core_pos.use_case.WifiRelayDelete;
import de.schaffbar.core_pos.use_case.WifiRelaySwitchOff;
import de.schaffbar.core_pos.use_case.WifiRelayUpdate;

@Validated
@RestController
@RequiredArgsConstructor
@RequestMapping(path = "/api/v1/wifi-relays")
public class WifiRelayController {

    private final @NonNull WifiRelayReadFacade wifiRelayReadFacade;

    private final @NonNull WifiRelayCreate wifiRelayCreate;

    private final @NonNull WifiRelayUpdate wifiRelayUpdate;

    private final @NonNull WifiRelaySwitchOff wifiRelaySwitchOff;

    private final @NonNull WifiRelayDelete wifiRelayDelete;

    // ------------------------------------------------------------------------
    // query

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<List<WifiRelayApiDto>> getWifiRelays() {
        return ResponseEntity.ok(this.wifiRelayReadFacade.getWifiRelays().stream() //
                .map(WifiRelayApiModel.MAPPER::toWifiRelayApiDto) //
                .toList());
    }

    @GetMapping(value = "/{wifiRelayId}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<WifiRelayApiDto> getWifiRelay(@PathVariable @NotNull @Valid WifiRelayId wifiRelayId) {
        WifiRelayApiDto wifiRelay = this.wifiRelayReadFacade.getWifiRelay(wifiRelayId) //
                .map(WifiRelayApiModel.MAPPER::toWifiRelayApiDto) //
                .orElseThrow(() -> ResourceNotFoundException.wifiRelay(wifiRelayId));

        return ResponseEntity.ok(wifiRelay);
    }

    @GetMapping(value = "/{wifiRelayId}/state", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<WifiRelayStateApiDto> getWifiRelayState(@PathVariable @NotNull @Valid WifiRelayId wifiRelayId) {
        WifiRelayStateApiDto wifiRelayState = this.wifiRelayReadFacade.getWifiRelayState(wifiRelayId) //
                .map(WifiRelayApiModel.MAPPER::toWifiRelayStateApiDto) //
                .orElseThrow(() -> ResourceNotFoundException.wifiRelay(wifiRelayId));

        return ResponseEntity.ok(wifiRelayState);
    }

    @GetMapping(value = "/{wifiRelayId}/connection-test", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<WifiRelayConnectionTestApiDto> getWifiRelayConnectionTest(@PathVariable @NotNull @Valid WifiRelayId wifiRelayId) {
        WifiRelayConnectionTestApiDto wifiRelayConnectionTest = this.wifiRelayReadFacade.getWifiRelayConnectionTest(wifiRelayId) //
                .map(WifiRelayApiModel.MAPPER::toWifiRelayConnectionTestApiDto) //
                .orElseThrow(() -> ResourceNotFoundException.wifiRelay(wifiRelayId));

        return ResponseEntity.ok(wifiRelayConnectionTest);
    }

    // ------------------------------------------------------------------------
    // command

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Void> createWifiRelay(@RequestBody @NotNull @Valid CreateWifiRelayRequestBody requestBody) {
        CreateWifiRelayCommand command = WifiRelayApiModel.MAPPER.toCreateWifiRelayCommand(requestBody);
        WifiRelayId wifiRelayId = this.wifiRelayCreate.process(command);
        URI location = URI.create("/api/v1/wifi-relays/" + wifiRelayId.getValue());

        return ResponseEntity.created(location).build();
    }

    @PutMapping(value = "/{wifiRelayId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Void> updateWifiRelay( //
            @PathVariable @NotNull @Valid WifiRelayId wifiRelayId, //
            @RequestBody @NotNull @Valid UpdateWifiRelayRequestBody requestBody //
    ) {
        UpdateWifiRelayCommand command = WifiRelayApiModel.MAPPER.toUpdateWifiRelayCommand(wifiRelayId, requestBody);
        this.wifiRelayUpdate.process(command);

        return ResponseEntity.noContent().build();
    }

    @PutMapping(value = "/{wifiRelayId}/switch-off")
    public ResponseEntity<Void> switchOffWifiRelay(@PathVariable @NotNull @Valid WifiRelayId wifiRelayId) {
        this.wifiRelaySwitchOff.process(wifiRelayId);

        return ResponseEntity.noContent().build();
    }

    @DeleteMapping(value = "/{wifiRelayId}")
    public ResponseEntity<Void> deleteWifiRelay( //
            @PathVariable @NotNull @Valid WifiRelayId wifiRelayId, //
            @RequestParam(defaultValue = "false") boolean force //
    ) {
        this.wifiRelayDelete.process(wifiRelayId, force);

        return ResponseEntity.noContent().build();
    }

}
