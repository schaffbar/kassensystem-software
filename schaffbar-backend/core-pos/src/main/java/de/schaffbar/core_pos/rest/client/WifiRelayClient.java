package de.schaffbar.core_pos.rest.client;

import static java.util.Objects.requireNonNull;

import java.net.URI;
import java.util.Optional;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.http.client.ClientHttpRequestFactoryBuilder;
import org.springframework.boot.http.client.HttpClientSettings;
import org.springframework.boot.http.client.HttpRedirects;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.JsonNode;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayState;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayViews.WifiRelayView;

@Slf4j
@Component
public class WifiRelayClient {

    // IpAddress has no port: a relay is asked on the default port of its protocol (80 for http)
    private static final int DEFAULT_PORT = -1;

    private final RestClient restClient;

    private final int port;

    @Autowired
    public WifiRelayClient(RestClient.Builder restClientBuilder, WifiRelayProperties properties) {
        this(restClientBuilder, properties, DEFAULT_PORT);
    }

    // a test asks a fake relay on a port of its own – the API gives no way to send a port
    WifiRelayClient(RestClient.Builder restClientBuilder, WifiRelayProperties properties, int port) {
        // WR-6 – the connect timeout and the read timeout of the relay; the builder is a prototype bean (a new one per
        // injection point), so these settings reach no other client
        HttpClientSettings settings = HttpClientSettings.defaults() //
                .withTimeouts(properties.connectTimeout(), properties.readTimeout()) //
                .withRedirects(HttpRedirects.DONT_FOLLOW);

        this.restClient = restClientBuilder //
                .requestFactory(ClientHttpRequestFactoryBuilder.jdk().build(settings)) //
                .build();
        this.port = port;
    }

    // ------------------------------------------------------------------------
    // query

    // WR-5 – only a GET without body on the state URL of its type, never an on/off path
    public WifiRelayAnswer getState(WifiRelayView wifiRelay) {
        requireNonNull(wifiRelay, "wifiRelay must not be null");

        return switch (wifiRelay.type()) {
            case SHELLY_1 -> getGen1State(wifiRelay);
            case SHELLY_1_GEN3 -> getRpcState(wifiRelay);
        };
    }

    // ------------------------------------------------------------------------
    // command

    // WR-7 – the off command of its type; OFF only when the relay confirms it, every other outcome UNREACHABLE
    public WifiRelayAnswer switchOff(WifiRelayView wifiRelay) {
        requireNonNull(wifiRelay, "wifiRelay must not be null");

        WifiRelayAnswer answer = switch (wifiRelay.type()) {
            case SHELLY_1 -> switchOffGen1(wifiRelay);
            case SHELLY_1_GEN3 -> switchOffRpc(wifiRelay);
        };

        if (answer.state() == WifiRelayState.OFF) {
            log.info("WLAN relay [id: {}, ipAddress: {}] confirmed the off command", wifiRelay.id().getValue(), wifiRelay.ipAddress().getValue());
        }

        return answer;
    }

    // ------------------------------------------------------------------------
    // helper

    // the Gen1 API: GET /relay/0 → {"ison": true, …}
    private WifiRelayAnswer getGen1State(WifiRelayView wifiRelay) {
        return askState(wifiRelay, "/relay/0", "ison");
    }

    // the RPC API (Gen2 and later): GET /rpc/Switch.GetStatus?id=0 → {"id": 0, "output": true, …}
    private WifiRelayAnswer getRpcState(WifiRelayView wifiRelay) {
        return askState(wifiRelay, "/rpc/Switch.GetStatus?id=0", "output");
    }

    // the Gen1 API: GET /relay/0?turn=off → {"ison": false, …} – confirmed only by the new state off
    private WifiRelayAnswer switchOffGen1(WifiRelayView wifiRelay) {
        return send(wifiRelay, offPathAndQuery(wifiRelay), "the boolean field 'ison' = false", answer -> booleanField(answer, "ison") //
                .filter(isOn -> !isOn) //
                .map(_ -> WifiRelayState.OFF));
    }

    // the RPC API: GET /rpc/Switch.Set?id=0&on=false → {"was_on": true} – it reports the state before, either value
    // confirms the command
    private WifiRelayAnswer switchOffRpc(WifiRelayView wifiRelay) {
        return send(wifiRelay, offPathAndQuery(wifiRelay), "the boolean field 'was_on'", answer -> booleanField(answer, "was_on") //
                .map(_ -> WifiRelayState.OFF));
    }

    // WR-4 – the off command comes from the type: the URL the portal shows as „Aus:“ and the switch box gets after the
    // switch-over (#28)
    private String offPathAndQuery(WifiRelayView wifiRelay) {
        return wifiRelay.type().getPath() + wifiRelay.type().getOffCommand();
    }

    // WR-6 – an answer without the boolean field of the type is no state
    private WifiRelayAnswer askState(WifiRelayView wifiRelay, String pathAndQuery, String stateField) {
        return send(wifiRelay, pathAndQuery, "the boolean field '" + stateField + "'", answer -> booleanField(answer, stateField) //
                .map(isOn -> isOn ? WifiRelayState.ON : WifiRelayState.OFF));
    }

    // what every call shares: one GET without body with the relay's timeouts, the response time, every failure as
    // UNREACHABLE – also an answer the reader finds no state in (empty), described by expectedAnswer for the log
    private WifiRelayAnswer send(WifiRelayView wifiRelay, String pathAndQuery, String expectedAnswer, Function<JsonNode, Optional<WifiRelayState>> reader) {
        URI uri = uri(wifiRelay, pathAndQuery);
        long start = System.nanoTime();
        try {
            JsonNode answer = this.restClient.get() //
                    .uri(uri) //
                    .retrieve() //
                    .body(JsonNode.class);
            long responseTimeInMillis = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start);

            return Optional.ofNullable(answer) //
                    .flatMap(reader) //
                    .map(state -> WifiRelayAnswer.answered(state, responseTimeInMillis)) //
                    .orElseGet(() -> unreachable(wifiRelay, uri, "answer without " + expectedAnswer + ": " + answer));
        }
        catch (RestClientException exception) {
            // WR-6 – a timeout, no connection, an HTTP error status or a body that is not JSON
            String reason = exception.getClass().getSimpleName() + ": " + exception.getMessage() + " – " + exception.getMostSpecificCause();

            return unreachable(wifiRelay, uri, reason);
        }
    }

    private URI uri(WifiRelayView wifiRelay, String pathAndQuery) {
        String host = wifiRelay.ipAddress().getValue();
        String authority = this.port == DEFAULT_PORT ? host : host + ":" + this.port;

        return URI.create(wifiRelay.type().getProtocol() + "://" + authority + pathAndQuery);
    }

    private Optional<Boolean> booleanField(JsonNode answer, String field) {
        JsonNode value = answer.get(field);
        if (value == null || !value.isBoolean()) {
            return Optional.empty();
        }

        return Optional.of(value.booleanValue());
    }

    private WifiRelayAnswer unreachable(WifiRelayView wifiRelay, URI uri, String reason) {
        log.info("WLAN relay [id: {}, ipAddress: {}] does not answer {}: {}", wifiRelay.id().getValue(), wifiRelay.ipAddress().getValue(), uri, reason);

        return WifiRelayAnswer.unreachable();
    }

    // ------------------------------------------------------------------------
    // answer

    // getState: ON, OFF or UNREACHABLE; switchOff: OFF when the relay confirmed the off command, else UNREACHABLE (WR-7)
    public record WifiRelayAnswer( //
            @NotNull WifiRelayState state, //
            @PositiveOrZero Long responseTimeInMillis // null exactly when the relay does not answer (UNREACHABLE)
    ) {

        // --------------------------------------------------------------------
        // static factories

        public static WifiRelayAnswer answered(WifiRelayState state, long responseTimeInMillis) {
            return new WifiRelayAnswer(state, responseTimeInMillis);
        }

        public static WifiRelayAnswer unreachable() {
            return new WifiRelayAnswer(WifiRelayState.UNREACHABLE, null);
        }

    }

}
