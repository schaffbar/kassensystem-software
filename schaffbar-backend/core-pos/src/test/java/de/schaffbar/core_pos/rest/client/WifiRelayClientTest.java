package de.schaffbar.core_pos.rest.client;

import static de.schaffbar.core_pos.builder.ViewBuilder.wifiRelayView;
import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.web.client.RestClient;

import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayState;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayType;
import de.schaffbar.core_pos.domain.wifi_relay.WifiRelayViews.WifiRelayView;
import de.schaffbar.core_pos.rest.client.WifiRelayClient.WifiRelayAnswer;
import de.schaffbar.core_pos.shared.id.IpAddress;

// the client against a fake relay on this machine (JDK HttpServer, a ServerSocket) – the paths and fields of each type,
// that it never switches (WR-5) and that every answer that is no state ends as UNREACHABLE – within its timeouts (WR-6)
class WifiRelayClientTest {

    private final List<String> requests = new CopyOnWriteArrayList<>();

    private final CountDownLatch releaseHangingRelay = new CountDownLatch(1);

    private HttpServer relay;

    private ServerSocket silentRelay;

    @AfterEach
    void stopRelay() throws IOException {
        this.releaseHangingRelay.countDown();
        if (this.relay != null) {
            this.relay.stop(0);
        }
        if (this.silentRelay != null) {
            this.silentRelay.close();
        }
    }

    // ------------------------------------------------------------------------
    // getState

    // the state URL and the boolean field of each type – SHELLY_1 the Gen1 API, SHELLY_1_GEN3 the RPC API
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = { //
            "SHELLY_1      | /relay/0                   | {\"ison\": true, \"has_timer\": false}               | ON", //
            "SHELLY_1      | /relay/0                   | {\"ison\": false, \"has_timer\": false}              | OFF", //
            "SHELLY_1_GEN3 | /rpc/Switch.GetStatus?id=0 | {\"id\": 0, \"source\": \"init\", \"output\": true}  | ON", //
            "SHELLY_1_GEN3 | /rpc/Switch.GetStatus?id=0 | {\"id\": 0, \"source\": \"init\", \"output\": false} | OFF" //
    })
    void getState_readsTheFieldOfTheTypeFromItsStateUrl(WifiRelayType type, String stateUrl, String answer, WifiRelayState expectedState) throws IOException {
        // given
        int port = givenRelayAnsweringOn(stateUrl, 200, "application/json", answer);
        WifiRelayClient client = client(port);

        // when
        WifiRelayAnswer wifiRelayAnswer = client.getState(relayOnThisMachine(type));

        // then
        assertThat(wifiRelayAnswer.state()).isEqualTo(expectedState);
        assertThat(wifiRelayAnswer.responseTimeInMillis()).isNotNull().isNotNegative().isLessThan(2000L);
    }

    // WR-5 – only asks, never switches
    @ParameterizedTest
    @CsvSource({ //
            "SHELLY_1, /relay/0, GET /relay/0 without body", //
            "SHELLY_1_GEN3, /rpc/Switch.GetStatus?id=0, GET /rpc/Switch.GetStatus?id=0 without body" //
    })
    void getState_sendsOnlyAGetWithoutBodyToTheStateUrl(WifiRelayType type, String stateUrl, String expectedRequest) throws IOException {
        // given
        int port = givenRelayAnsweringOn(stateUrl, 200, "application/json", "{\"ison\": true, \"output\": true}");
        WifiRelayClient client = client(port);

        // when
        client.getState(relayOnThisMachine(type));

        // then
        expectRequests(expectedRequest);
    }

    // WR-6 – a password (401), another device or the wrong type (404), a relay error (500)
    @ParameterizedTest
    @ValueSource(ints = {401, 404, 500})
    void getState_errorStatus_isUnreachable(int status) throws IOException {
        // given
        int port = givenRelayAnsweringOn("/rpc/Switch.GetStatus?id=0", status, "application/json", "{\"output\": true}");
        WifiRelayClient client = client(port);

        // when
        WifiRelayAnswer wifiRelayAnswer = client.getState(relayOnThisMachine(WifiRelayType.SHELLY_1_GEN3));

        // then
        expectUnreachable(wifiRelayAnswer);
    }

    // WR-6 – another device at the address
    @Test
    void getState_answerThatIsNoJson_isUnreachable() throws IOException {
        // given
        int port = givenRelayAnsweringOn("/rpc/Switch.GetStatus?id=0", 200, "text/html", "<html><body>Router</body></html>");
        WifiRelayClient client = client(port);

        // when
        WifiRelayAnswer wifiRelayAnswer = client.getState(relayOnThisMachine(WifiRelayType.SHELLY_1_GEN3));

        // then
        expectUnreachable(wifiRelayAnswer);
    }

    // WR-6 – a broken JSON body
    @Test
    void getState_answerThatIsBrokenJson_isUnreachable() throws IOException {
        // given
        int port = givenRelayAnsweringOn("/rpc/Switch.GetStatus?id=0", 200, "application/json", "{\"output\": tr");
        WifiRelayClient client = client(port);

        // when
        WifiRelayAnswer wifiRelayAnswer = client.getState(relayOnThisMachine(WifiRelayType.SHELLY_1_GEN3));

        // then
        expectUnreachable(wifiRelayAnswer);
    }

    // WR-6 – the wrong type chosen: a Gen1 relay answers its own field
    @Test
    void getState_answerWithoutTheFieldOfTheType_isUnreachable() throws IOException {
        // given
        int port = givenRelayAnsweringOn("/rpc/Switch.GetStatus?id=0", 200, "application/json", "{\"ison\": true}");
        WifiRelayClient client = client(port);

        // when
        WifiRelayAnswer wifiRelayAnswer = client.getState(relayOnThisMachine(WifiRelayType.SHELLY_1_GEN3));

        // then
        expectUnreachable(wifiRelayAnswer);
    }

    @ParameterizedTest
    @ValueSource(strings = {"{\"output\": \"true\"}", "{\"output\": 1}", "{\"output\": null}", "[true]", "null"})
    void getState_fieldThatIsNoBoolean_isUnreachable(String answer) throws IOException {
        // given
        int port = givenRelayAnsweringOn("/rpc/Switch.GetStatus?id=0", 200, "application/json", answer);
        WifiRelayClient client = client(port);

        // when
        WifiRelayAnswer wifiRelayAnswer = client.getState(relayOnThisMachine(WifiRelayType.SHELLY_1_GEN3));

        // then
        expectUnreachable(wifiRelayAnswer);
    }

    @Test
    void getState_emptyAnswer_isUnreachable() throws IOException {
        // given
        int port = givenRelayAnsweringOn("/relay/0", 200, "application/json", "");
        WifiRelayClient client = client(port);

        // when
        WifiRelayAnswer wifiRelayAnswer = client.getState(relayOnThisMachine(WifiRelayType.SHELLY_1));

        // then
        expectUnreachable(wifiRelayAnswer);
    }

    // WR-5 – only the fixed path of the type is asked, a redirect is not followed
    @Test
    void getState_redirect_isNotFollowed() throws IOException {
        // given
        int port = givenRelayRedirectingFrom("/relay/0", "/relay/0?turn=on");
        WifiRelayClient client = client(port);

        // when
        WifiRelayAnswer wifiRelayAnswer = client.getState(relayOnThisMachine(WifiRelayType.SHELLY_1));

        // then
        expectUnreachable(wifiRelayAnswer);
        expectRequests("GET /relay/0 without body");
    }

    // WR-6 – the connection is accepted, but no answer comes: the read timeout ends it, not the connect timeout
    @Test
    void getState_relayThatAcceptsButDoesNotAnswer_isUnreachableAfterTheReadTimeout() throws IOException {
        // given
        Duration connectTimeout = Duration.ofSeconds(5);
        Duration readTimeout = Duration.ofMillis(500);
        int port = givenRelayThatAcceptsButDoesNotAnswer();
        WifiRelayClient client = client(port, connectTimeout, readTimeout);

        // when
        long start = System.nanoTime();
        WifiRelayAnswer wifiRelayAnswer = client.getState(relayOnThisMachine(WifiRelayType.SHELLY_1_GEN3));
        Duration elapsed = Duration.ofNanos(System.nanoTime() - start);

        // then
        expectUnreachable(wifiRelayAnswer);
        expectEndedByTheReadTimeout(elapsed, readTimeout);
    }

    // WR-6 – "the complete answer": a body that stops after the headers ends after the read timeout too
    @Test
    void getState_answerThatStopsAfterTheHeaders_isUnreachableAfterTheReadTimeout() throws IOException {
        // given
        Duration connectTimeout = Duration.ofSeconds(5);
        Duration readTimeout = Duration.ofMillis(500);
        int port = givenRelayThatStopsAfterTheHeaders("/rpc/Switch.GetStatus?id=0");
        WifiRelayClient client = client(port, connectTimeout, readTimeout);

        // when
        long start = System.nanoTime();
        WifiRelayAnswer wifiRelayAnswer = client.getState(relayOnThisMachine(WifiRelayType.SHELLY_1_GEN3));
        Duration elapsed = Duration.ofNanos(System.nanoTime() - start);

        // then
        expectUnreachable(wifiRelayAnswer);
        expectEndedByTheReadTimeout(elapsed, readTimeout);
    }

    // WR-6 – nobody listens: refused at once, long before either timeout
    @Test
    void getState_noConnection_isUnreachableAtOnce() throws IOException {
        // given
        Duration connectTimeout = Duration.ofSeconds(5);
        Duration readTimeout = Duration.ofSeconds(5);
        int port = givenClosedPort();
        WifiRelayClient client = client(port, connectTimeout, readTimeout);

        // when
        long start = System.nanoTime();
        WifiRelayAnswer wifiRelayAnswer = client.getState(relayOnThisMachine(WifiRelayType.SHELLY_1));
        Duration elapsed = Duration.ofNanos(System.nanoTime() - start);

        // then
        expectUnreachable(wifiRelayAnswer);
        assertThat(elapsed).isLessThan(Duration.ofSeconds(1));
    }

    // ------------------------------------------------------------------------
    // given

    // answers the path with the query – every other path with 404, as a Shelly does
    private int givenRelayAnsweringOn(String pathAndQuery, int status, String contentType, String body) throws IOException {
        return startRelay(exchange -> {
            if (!exchange.getRequestURI().toString().equals(pathAndQuery)) {
                respond(exchange, 404, "application/json", "{\"code\": 404}");
                return;
            }
            respond(exchange, status, contentType, body);
        });
    }

    private int givenRelayRedirectingFrom(String path, String location) throws IOException {
        return startRelay(exchange -> {
            if (exchange.getRequestURI().toString().equals(path)) {
                exchange.getResponseHeaders().add("Location", location);
                respond(exchange, 302, "text/plain", "");
                return;
            }
            respond(exchange, 200, "application/json", "{\"ison\": true}");
        });
    }

    private int givenRelayThatStopsAfterTheHeaders(String pathAndQuery) throws IOException {
        return startRelay(exchange -> {
            if (!exchange.getRequestURI().toString().equals(pathAndQuery)) {
                respond(exchange, 404, "application/json", "{\"code\": 404}");
                return;
            }
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, 0);
            OutputStream responseBody = exchange.getResponseBody();
            responseBody.write("{\"output\": ".getBytes(StandardCharsets.UTF_8));
            responseBody.flush();
            awaitRelease();
            exchange.close();
        });
    }

    // the operating system completes the connection (backlog), nobody ever reads or answers
    private int givenRelayThatAcceptsButDoesNotAnswer() throws IOException {
        this.silentRelay = new ServerSocket(0, 50, InetAddress.getLoopbackAddress());

        return this.silentRelay.getLocalPort();
    }

    private int givenClosedPort() throws IOException {
        try (ServerSocket socket = new ServerSocket(0, 50, InetAddress.getLoopbackAddress())) {
            return socket.getLocalPort();
        }
    }

    // ------------------------------------------------------------------------
    // then

    private void expectUnreachable(WifiRelayAnswer wifiRelayAnswer) {
        assertThat(wifiRelayAnswer.state()).isEqualTo(WifiRelayState.UNREACHABLE);
        assertThat(wifiRelayAnswer.responseTimeInMillis()).isNull();
    }

    private void expectRequests(String... expectedRequests) {
        assertThat(this.requests).containsExactly(expectedRequests);
    }

    // after the read timeout, with a margin for ending the request – far below the connect timeout of the test
    private void expectEndedByTheReadTimeout(Duration elapsed, Duration readTimeout) {
        assertThat(elapsed).isBetween(readTimeout.minusMillis(50), readTimeout.plusMillis(500));
    }

    // ------------------------------------------------------------------------
    // helper

    // timeouts of the test's own, long enough for a fake relay on this machine – the test is not about them
    private WifiRelayClient client(int port) {
        return client(port, Duration.ofSeconds(5), Duration.ofSeconds(5));
    }

    private WifiRelayClient client(int port, Duration connectTimeout, Duration readTimeout) {
        return new WifiRelayClient(RestClient.builder(), new WifiRelayProperties(connectTimeout, readTimeout), port);
    }

    // the fake relay listens on this machine – the loopback address is the subject, not a random one
    private WifiRelayView relayOnThisMachine(WifiRelayType type) {
        return wifiRelayView().type(type).ipAddress(IpAddress.of("127.0.0.1")).build();
    }

    private int startRelay(HttpHandler handler) throws IOException {
        this.relay = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        this.relay.setExecutor(Executors.newCachedThreadPool());
        this.relay.createContext("/", exchange -> {
            recordRequest(exchange);
            handler.handle(exchange);
        });
        this.relay.start();

        return this.relay.getAddress().getPort();
    }

    private void recordRequest(HttpExchange exchange) throws IOException {
        int bodyLength = exchange.getRequestBody().readAllBytes().length;
        String body = bodyLength == 0 ? "without body" : "with a body of " + bodyLength + " bytes";
        this.requests.add(exchange.getRequestMethod() + " " + exchange.getRequestURI() + " " + body);
    }

    private void awaitRelease() {
        try {
            this.releaseHangingRelay.await();
        }
        catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        }
    }

    private void respond(HttpExchange exchange, int status, String contentType, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", contentType);
        exchange.sendResponseHeaders(status, bytes.length == 0 ? -1 : bytes.length);
        try (OutputStream responseBody = exchange.getResponseBody()) {
            responseBody.write(bytes);
        }
    }

}
