---
name: backend-use-case
description: How the core-pos layer between controllers, jobs and aggregates is built – use cases in `use_case/` (one class per change, named after the aggregate whose state changes and its entity's command, one `process(…)` with `@Command`, the order existence → rules with a second aggregate → service calls, a batch all or nothing, an aggregate found by its state, a use case that chooses between two others), jobs in `job/` (a trigger on a schedule that calls only a use case) and read facades in `read_facade/` (one per controller and named after it, `@Query` only, views of their own that combine several aggregates, a query with a precondition), clients of devices in `rest.client` (a `@Component` on Spring's `RestClient` that read facades and use cases call, a device that does not answer is a result), what they may call and return, their tests and ArchUnit rules. Use when adding or changing a use case, a job, a read facade or a client of a device, when a change or a check needs a second aggregate, when something has to happen on a schedule, when deciding whether something belongs in a use case, a service or a read facade, when a controller needs a new query, or when reviewing any of these.
---

# Use cases, jobs and read facades in core-pos

Between the controllers and the aggregates sit two kinds of classes – one for changes, one for queries. A change
that nobody requests but a schedule starts comes from a job, through a use case as well:

```txt
controller ── a change ──▶ use_case/<Aggregate><EntityCommand>.process(…)  ──▶ services: queries, then command(s)
           ── a query ───▶ read_facade/<Controller>ReadFacade.get…(…)        ──▶ services: queries only
job ───────── a change ──▶ use_case/<Aggregate><EntityCommand>.process(…)          │
  (@Scheduled)                                            <Aggregate>Service ──────┘ entity, repository, outbox
```

- **A controller knows only use cases and its read facade** – every change goes through a use case, every query
  through the read facade, also when either only forwards to one service;
  so every controller looks the same. A controller without queries has no read facade (`WorkshopUsageController`,
  section "Read facade").
- **A job knows only use cases** – it is an entry point like a controller, started by the clock instead of a request
  (section "Job").
- **Both call services, never the other way round**, and a service never calls another service
  (skill `backend-aggregate`). Neither sees an entity: services give them views, they give services commands and value
  objects.
- Everything that needs a second aggregate – a check, a cleanup, a value from elsewhere – is a use case. What one
  aggregate can check alone stays in its service or entity (skill `backend-aggregate`, "Where a rule lives").
- **A call to a device goes through a client** in `rest.client` – read facades and use cases call it, never a
  service, a controller or a job (section "Client", ADR 0011).

Project rules: `schaffbar-backend/AGENTS.md`. Tests: skill `backend-testing`. Controllers and API models: skill
`backend-rest-api`.

Reference implementations:

| What it shows | Class |
| --- | --- |
| a use case that only forwards | `use_case/RfidReaderCreate` |
| a rule with a second aggregate | `use_case/RfidReaderChangeType` |
| an aggregate found by its state, two rules, the command built from other aggregates | `use_case/WorkshopSessionClose` |
| a batch – all or nobody | `use_case/ToolCertificationCreate` |
| a rejection, then the cleanup of several aggregates in one transaction | `use_case/CustomerDelete` |
| choosing between two use cases | `use_case/ToolUsageToggle` |
| a use case started by a job, with a cutoff and a property | `use_case/RfidTagAssignmentCancelExpired` + `job/RfidTagAssignmentCancelExpiredJob` + `job/RfidTagAssignmentProperties` |
| a read facade that only forwards | `read_facade/RfidReaderReadFacade` |
| a read facade with a view of its own over several aggregates | `read_facade/WorkshopSessionReadFacade` + `OpenWorkshopSessionViews` |
| queries with a precondition | `read_facade/DeviceReadFacade` |
| a read facade that asks a device through a client, with a view of its own | `read_facade/WifiRelayReadFacade` + `WifiRelayStateViews` + `rest/client/WifiRelayClient` + `WifiRelayProperties` |
| a use case that needs a device's confirmation before it changes a row, and a forced variant without the device | `use_case/WifiRelayDelete` + `rest/client/WifiRelayClient.switchOff` |

## Use case

```java
@Service
@Validated
@RequiredArgsConstructor
public class RfidReaderChangeType {

    private final @NonNull RfidReaderService rfidReaderService;

    private final @NonNull ToolService toolService;

    @Command
    public void process(@NotNull @Valid ChangeRfidReaderTypeCommand command) {
        RfidReaderView rfidReader = this.rfidReaderService.getRfidReader(command.id()) //
                .orElseThrow(() -> ResourceNotFoundException.rfidReader(command.id()));

        if (rfidReader.type() == RfidReaderType.SWITCH_BOX) {
            ensureNoToolAssigned(command.id());
        }

        this.rfidReaderService.changeRfidReaderType(command);
    }

    // ------------------------------------------------------------------------
    // helper

    // R-3
    private void ensureNoToolAssigned(RfidReaderId rfidReaderId) {
        this.toolService.getTool(rfidReaderId) //
                .ifPresent(_ -> throwRfidReaderHasToolAssignedException(rfidReaderId));
    }

    private void throwRfidReaderHasToolAssignedException(RfidReaderId rfidReaderId) {
        throw RfidReaderHasToolAssignedException.changeType(rfidReaderId);
    }

}
```

### Name

`<Aggregate><EntityCommand>`:

- **The prefix is the aggregate whose state changes** – the one whose service command the use case calls. When
  several change, it is the one the action is about: `WorkshopUsageStart` also starts a session, `CustomerDelete`
  also frees the tag. It is not the aggregate the action starts from: requesting a tag for a customer changes the
  assignment, so it is `RfidTagAssignmentRequest`, not `CustomerRequestRfidTagAssignment`. The whole name tells two
  aggregates with the same start apart – `ToolUsageStart` belongs to `ToolUsage`, not `Tool`.
- **The action is the entity's command** without the aggregate's name – the table "entity command → service command
  → use case" in skill `backend-aggregate`, "Service": `ToolCertificationPause`, `RfidReaderChangeType`,
  `ToolAssignRfidReader`, `RfidTagAssignmentAssignRfidTag`; create and delete are `ToolCreate`, `ToolDelete`.
- A use case that only chooses between two others is named after what it does: `ToolUsageToggle`.
- **The entity's command already has a use case, and a second one reaches it another way** (another trigger, another
  selection): the name gets a suffix that says which – `RfidTagAssignmentCancelExpired` (the job cancels the request
  that waited too long) next to `RfidTagAssignmentCancel` (the portal cancels the request of one person); the service
  command gets the same word (`cancelExpiredRfidTagAssignment`), the entity's command stays (`cancel()`). A second
  caller of the same action with the same input (`CustomerDelete` cancels through `cancelRfidTagAssignment`) needs no
  new name.
- **No ArchUnit rule checks the name** (decided 23.11.2026: a check of the prefix alone let the wrong aggregate
  through, a full check needs a list of exceptions) – check these points when writing one and in the review.

### Shape

- `@Service` `@Validated` `@RequiredArgsConstructor`, `public class`. It is called by a controller or a job (section
  "Job"), never by a service. Dependencies are `private final @NonNull`
  fields: **the services of any aggregates**, and other use cases only to choose between whole actions with their
  rules (`ToolUsageToggle` → `ToolUsageStart` or `ToolUsageStop`), and a client of `rest.client` when the change
  calls a device (section "Client"). Never a repository (they are package-private), the `OutboxEventStore` or a read
  facade.
- **One public method `process(…)` with `@Command`.** It is the transaction of the whole change: all service calls
  commit together or not at all – a check-out that is refused also switches no tool off (`WorkshopUsageStop`), a
  customer is deleted together with the cleanup of the other aggregates (`CustomerDelete`).
- **Input** is a command of the aggregate or value objects, every parameter validated: `@NotNull @Valid CustomerId`,
  `@NotNull @Valid ChangeRfidReaderTypeCommand`, a list `@NotEmpty List<@NotNull @Valid CustomerId>`, an enum
  `@NotNull` – never a raw `UUID` or `String`.
- **At most two values** – a third makes them a command of the aggregate (in its `*Commands`), and `process` takes
  only that command: `process(@NotNull @Valid CreateToolCertificationsCommand command)`, a batch command too when the
  entity's command is for one entry. Why: a long parameter list of value objects of the same type (`CustomerId`
  twice) is easy to mix up, and a command names each value (decided 19.12.2026, issue #22).
- **It returns `void` or the id of what it created** (`ToolCreate` → `ToolId`) – never a view. Who needs the state
  after the change reads it from the read facade afterwards: the device controller checks in, then reads the stay
  (`DeviceReadFacade.getWorkshopStay`); it toggles a tool, then asks `isToolInUse`.
- Only the section `// helper` with the `ensure…`, `throw…` and other private helpers.

### What `process` does, in this order

1. **Load or check what it refers to** – every referenced aggregate exists, else
   `orElseThrow(() -> ResourceNotFoundException.customer(customerId))` (`404`). For a list, **all entries before any
   rule**: a batch with an unknown customer answers `404`, not the `409` of a rule that one of the others breaks
   (TC-4 in `ToolCertificationCreate`). What it loads it keeps as a view – the rules and the command need it.
   - **An aggregate found by its state** ("the open session of the customer", "the running visit") is found by a
     query in that state, and `orElseThrow` throws the rule's exception – then the service command gets its
     id: `getOpenWorkshopSession(customerId).map(WorkshopSessionView::id).orElseThrow(() -> new
     NoOpenWorkshopSessionException(customerId))` in `WorkshopSessionClose`, with the rule id in a comment.
2. **The rules with a second aggregate** – one `ensure…(…)` each, with the rule id above it and the `throw` in a
   `throw…` helper; the same as in a service (skill `backend-aggregate`, "How a check is written"). A rule that only one
   aggregate needs is not repeated here – the service or entity checks it, the exception passes through.
3. **The change** – the service command(s). A use case builds the command a service needs from what it gathered
   (`WorkshopSessionClose`: `CloseWorkshopSessionCommand` with both totals; `ToolUsageStart`: `StartToolUsageCommand`
   with the session of the running visit). A cleanup of other aggregates comes before the change it makes possible
   (`CustomerDelete`: free the tag, delete the certifications, remove the instructor, then delete the customer); a
   helper that acts is named with a verb of its own (`releaseRfidTag`), not `ensure…`.

- **A batch is all or nothing**: every entry is checked before the first change, and one exception rolls the
  whole transaction back – `ToolCertificationCreate` certifies all customers or none.
- **A use case that only forwards** (`RfidReaderCreate`, `ToolUpdate`) is written anyway – one class per change, so
  every controller looks the same. It has one path and no test of its own.
- A rule a use case enforces is an entry in the README of the aggregate it belongs to, "Enforced in"
  `` `RfidReaderChangeType` use case ``; implementing a rule turns its "Not enforced yet" into "Enforced in".
- **A value "until now"** (a cutoff, a point in time to compare with) is a parameter of `process`, `@NotNull
  Instant` – the caller computes it once, so a test can pass a fixed one instead of the clock
  (`RfidTagAssignmentCancelExpired.process(Instant requestedBefore)`).

## Job

A change that happens on a schedule – nobody requests it, the clock starts it:

```java
@Component
@RequiredArgsConstructor
public class RfidTagAssignmentCancelExpiredJob {

    private final @NonNull RfidTagAssignmentCancelExpired rfidTagAssignmentCancelExpired;

    private final @NonNull RfidTagAssignmentProperties rfidTagAssignmentProperties;

    // TA-13 – a request ends at most one run (a minute) after its timeout
    @Scheduled(fixedRate = 1, timeUnit = TimeUnit.MINUTES)
    public void cancelExpiredRfidTagAssignment() {
        Instant requestedBefore = Instant.now().minus(this.rfidTagAssignmentProperties.waitingTimeout());

        this.rfidTagAssignmentCancelExpired.process(requestedBefore);
    }

}
```

```java
// application.rfid-tag-assignment in application.yaml – @Validated: without a value the backend does not start
@Validated
@ConfigurationProperties("application.rfid-tag-assignment")
public record RfidTagAssignmentProperties(@NotNull Duration waitingTimeout) {}
```

- **In `job/`, named `<UseCase>Job`** – the use case it calls: `RfidTagAssignmentCancelExpiredJob`.
- **`@Component` `@RequiredArgsConstructor`, `public class`** – no `@Service` (it offers nothing to call) and no
  `@Validated` (its method takes no parameters). Fields are `private final @NonNull`: **use cases only** – never a
  service, a read facade or a repository (ArchUnit `jobsKnowOnlyUseCases`) –, and its properties record.
- **A property comes from a `@ConfigurationProperties` record** (decided 28.11.2026), which the job gets like any
  dependency – a `private final @NonNull` field through `@RequiredArgsConstructor`. **No `@Value` in a job and no
  constructor of its own**: Lombok does not copy `@Value` to the constructor parameter (an entry in `lombok.config`
  was decided against), and with `@Value` on a `final` field Spring would set it a second time by reflection after the
  constructor.
  - **One record per prefix `application.<topic>`, named `<Topic>Properties`** – `application.rfid-tag-assignment`
    → `RfidTagAssignmentProperties`; a client's under `application.rest.client.<device>` –
    `application.rest.client.wifi-relay` → `WifiRelayProperties`; a component per property, typed (`Duration`, not
    `String`), in the order of `application.yaml`.
  - **In `job/`, next to the job that reads it.** It is no `@Component`, so `jobsKnowOnlyUseCases` lets the job
    depend on it. The record of a client lives next to the client in `rest.client` (`WifiRelayProperties`, section
    "Client").
  - **`@Validated` with a constraint per component** (`@NotNull Duration waitingTimeout`): a missing value stops the
    start instead of failing every run.
  - **`@ConfigurationPropertiesScan` on `CorePosApplication`** binds every such record – a new one is not registered
    anywhere (no `@EnableConfigurationProperties`).
  - In `application.yaml` under `application.<topic>` with an environment variable and a default, like CORS:
    `waiting-timeout: ${RFID_TAG_ASSIGNMENT_WAITING_TIMEOUT:<default>}`. A value nobody needs to change without a build
    (the interval) stays in the code.
  - **A document names a property or its environment variable, never its value** – a README, an ADR, a skill, the
    Bruno docs, `AGENTS.md`, a code comment: "within the read timeout", "`WIFI_RELAY_READ_TIMEOUT`", never the number;
    the default stands only in `application.yaml`, a test uses values of its own. Why: the values change at any time,
    and every document that names one would have to change with them (pkrantz, 2026-12-26, issue #50).
- **One `@Scheduled` method, named after what it does** (`cancelExpiredRfidTagAssignment`), with the rule id above
  it: it computes the value the use case needs from the clock **once** (`Instant.now()` minus the timeout) and calls
  `process` with it – nothing else: no check, no loop, no `try`/`catch`. A failing run (an optimistic lock) is logged
  by Spring and the next run starts on time.
- **`@EnableScheduling`** is in `SchedulingConfiguration` (root package, next to `SecurityConfiguration`); the
  scheduler runs in every context, also in the integration tests – a job must do nothing to the data of a test that
  is not old enough (the timeout is real, no test waits that long).
- One backend container runs (`infrastructure/docker-compose.yml`) – no lock against a second instance (no ShedLock);
  with several instances a job would run in each.

## Read facade

```java
@Service
@Validated
@RequiredArgsConstructor
public class RfidReaderReadFacade {

    private final @NonNull RfidReaderService rfidReaderService;

    @Query
    public List<RfidReaderView> getRfidReaders() {
        return this.rfidReaderService.getRfidReaders();
    }

    @Query
    public Optional<RfidReaderView> getRfidReader(@NotNull @Valid RfidReaderId rfidReaderId) {
        return this.rfidReaderService.getRfidReader(rfidReaderId);
    }

}
```

### Shape

- **One per controller, named after it and used only by it** – `CustomerController` → `CustomerReadFacade`,
  `DashboardController` → `DashboardReadFacade`, `DeviceController` → `DeviceReadFacade`. A new query of a controller
  is a method of its read facade, never a second facade.
- **A controller that only changes has none** – `WorkshopUsageController` (check-in and check-out) has two use cases
  and no query. Why: a controller that only changes has nothing to read, and the purpose of the rule – one facade per
  controller, never shared – stays (decided 2026-12-20, issue #8); its first query brings the facade named after it.
- `@Service` `@Validated` `@RequiredArgsConstructor`, `public class`; dependencies are `private final @NonNull`
  services – any number – and the clients of `rest.client` for what a device answers (`WifiRelayClient`, section
  "Client"); never a use case or a repository.
- **Every public method is `@Query`** – a read-only transaction. It never calls a `@Command`, an entity command, a
  `save` or the outbox: in a read-only transaction a change would not be written.
- **Names and results** like a service query: `get…` returns views – `Optional<View>` when there may be nothing,
  `List<View>` –, `is…` / `has…` a `boolean`. Parameters are value objects, `@NotNull @Valid`. A filter of the API is
  a method of its own (`getToolCertifications(CustomerId)`, `getToolCertifications(ToolId)`) – the controller decides
  which one to call.
- Only the section `// helper`.

### Views of its own

A query that combines several aggregates returns a view of its own, in `<What it shows>Views` next to the facade:
`DashboardViews`, `DeviceViews`, `OpenWorkshopSessionViews` – named after what it shows, not after an aggregate
(`OpenWorkshopSessionViews`, because `WorkshopSessionViews` is the aggregate's).

- The same rules as an aggregate's views: records nested in `*Views` with `@Builder` and `@Validated`, every field
  validated (`@Valid` on value objects and on nested views, also as list elements: `List<@Valid @NotNull
  WorkshopUsageView>`), ids as value objects – never `UUID`. They may contain the views of the aggregates.
- They are no MapStruct mapper: the facade builds them in private `to<View>(…)` helpers
  (`toOpenWorkshopSessionView`).
- What a field means when it is `null` is a comment (`String toolName, // null when the tool was deleted`); a value
  computed from "now" uses one point in time for the whole view (`Instant now` once in `WorkshopSessionReadFacade`),
  so the parts fit together.

### A query with a precondition

A query throws, like a command, when it cannot answer:

- a referenced aggregate does not exist → `ResourceNotFoundException` (`404`):
  `WorkshopSessionReadFacade.getOpenWorkshopSession` for an unknown customer – while "no open session" is an empty
  `Optional`, not an error;
- a rule → its exception (`409`): `DeviceReadFacade.getCustomer(rfidTagId)` without an assignment →
  `NoCustomerAssignedException`;
- broken data → `IllegalStateException` with the ids (`500`): a running usage whose customer is gone
  (`DashboardReadFacade`), an assignment whose customer does not exist (`DeviceReadFacade.getCustomer`) – with a
  comment why it cannot happen (`// a customer with an open session cannot be deleted (CustomerDelete)`).

## Client

A call from the backend to a device – the first: asking a WLAN relay for its state (issue #50, ADR 0011), then
switching it off (issue #51):

```java
@Slf4j
@Component
public class WifiRelayClient {

    private static final int DEFAULT_PORT = -1;

    private final RestClient restClient;

    private final int port;

    @Autowired
    public WifiRelayClient(RestClient.Builder restClientBuilder, WifiRelayProperties properties) {
        this(restClientBuilder, properties, DEFAULT_PORT);
    }

    // a test asks a fake relay on a port of its own – the API gives no way to send a port
    WifiRelayClient(RestClient.Builder restClientBuilder, WifiRelayProperties properties, int port) {
        HttpClientSettings settings = HttpClientSettings.defaults() //
                .withTimeouts(properties.connectTimeout(), properties.readTimeout()) //
                .withRedirects(HttpRedirects.DONT_FOLLOW);
        this.restClient = restClientBuilder //
                .requestFactory(ClientHttpRequestFactoryBuilder.jdk().build(settings)) //
                .build();
        this.port = port;
    }

    public WifiRelayAnswer getState(WifiRelayView wifiRelay) {
        requireNonNull(wifiRelay, "wifiRelay must not be null");

        return switch (wifiRelay.type()) {
            case SHELLY_1 -> getGen1State(wifiRelay);
            case SHELLY_1_GEN3 -> getRpcState(wifiRelay);
        };
    }

    // WR-7 – OFF only when the relay confirms the off command of its type, every other outcome UNREACHABLE
    public WifiRelayAnswer switchOff(WifiRelayView wifiRelay) {
        requireNonNull(wifiRelay, "wifiRelay must not be null");

        return switch (wifiRelay.type()) {
            case SHELLY_1 -> switchOffGen1(wifiRelay);
            case SHELLY_1_GEN3 -> switchOffRpc(wifiRelay);
        };
    }

    // the Gen1 API: GET /relay/0 → {"ison": true, …}
    private WifiRelayAnswer getGen1State(WifiRelayView wifiRelay) {
        return askState(wifiRelay, "/relay/0", "ison");
    }

    // the RPC API: GET /rpc/Switch.GetStatus?id=0 → {"id": 0, "output": true, …}
    private WifiRelayAnswer getRpcState(WifiRelayView wifiRelay) {
        return askState(wifiRelay, "/rpc/Switch.GetStatus?id=0", "output");
    }

    // the Gen1 API: GET /relay/0?turn=off → {"ison": false, …} – confirmed only by the new state off
    private WifiRelayAnswer switchOffGen1(WifiRelayView wifiRelay) {
        return send(wifiRelay, offPathAndQuery(wifiRelay), "the boolean field 'ison' = false", answer -> booleanField(answer, "ison") //
                .filter(isOn -> !isOn) //
                .map(_ -> WifiRelayState.OFF));
    }

    // the RPC API: GET /rpc/Switch.Set?id=0&on=false → {"was_on": true} – either value confirms the command
    private WifiRelayAnswer switchOffRpc(WifiRelayView wifiRelay) { … }

    // WR-4 – the off command from WifiRelayType: getPath() + getOffCommand()
    private String offPathAndQuery(WifiRelayView wifiRelay) { … }

    // a state query reads the boolean field of its type: true → ON, false → OFF
    private WifiRelayAnswer askState(WifiRelayView wifiRelay, String pathAndQuery, String stateField) {
        return send(wifiRelay, pathAndQuery, "the boolean field '" + stateField + "'", answer -> booleanField(answer, stateField) //
                .map(isOn -> isOn ? WifiRelayState.ON : WifiRelayState.OFF));
    }

    // what every call shares: one GET without body with the timeouts, the response time, every failure – and every
    // answer the reader finds nothing in – as UNREACHABLE, logged at info
    private WifiRelayAnswer send(WifiRelayView wifiRelay, String pathAndQuery, String expectedAnswer, Function<JsonNode, Optional<WifiRelayState>> reader) { … }

}
```

- **In `rest.client`, named `<Device>Client`** – one per kind of device (`WifiRelayClient`), `@Component`, `public
  class`; no `@Service` (it is no part of the application layer – `BeanArchitectureTest` does not apply) and no
  `@Validated`: a `null` argument is a bug, `requireNonNull`.
- **It knows the device's protocol and nothing of the application** – **one public method per action** (`getState`,
  `switchOff`), each with a `switch` expression on the type without `default` to **one private method per type** with
  its path and field (`getGen1State` / `getRpcState`, `switchOffGen1` / `switchOffRpc`) – a new type does not compile
  without its methods; what all calls share stays in one place (`send`: the request with the timeouts, the response
  time, every failure as the result for "does not answer"). A command the aggregate's enum already holds (the off
  command of `WifiRelayType`, WR-4) is taken from there – the per-type method knows only how the answer confirms it.
  It takes the aggregate's view (`WifiRelayView`) and returns what the device answered as a record nested in the
  client (`WifiRelayAnswer`) – what that means for the page is decided by the read facade or use case. It depends on no service, use case, read facade or repository, and only read facades and use cases depend on it
  (ArchUnit, below).
- **Built on Spring's `RestClient` from Boot's injected `RestClient.Builder`** (`spring-boot-starter-restclient`). The
  builder bean is a prototype – a new one per injection point – so the client sets its own request factory with its
  own timeouts on it (`ClientHttpRequestFactoryBuilder.jdk()`, `HttpClientSettings`), and nothing reaches another
  client; never the global `spring.http.clients.*` properties. Redirects are not followed (`HttpRedirects.DONT_FOLLOW`
  – Boot's default follows them).
- **Its settings come from a `@ConfigurationProperties` record next to it**, `<Topic>Properties`, with the rules of a
  job's record (section "Job"): `WifiRelayProperties(@NotNull Duration connectTimeout, @NotNull Duration readTimeout)`
  for `application.rest.client.wifi-relay.connect-timeout` (`WIFI_RELAY_CONNECT_TIMEOUT`) and `…read-timeout`
  (`WIFI_RELAY_READ_TIMEOUT`) – a timeout each, set as they are on the request factory. The client has a constructor of
  its own (it builds the `RestClient`), so the public one is `@Autowired`; a package-private one takes what only its
  test needs (the port of the fake device).
- **A device that does not answer is a result, not an exception** – no connection, a timeout, an HTTP error status
  (`RestClientException` and its subclasses), an answer without the expected field: the client returns the result for
  "does not answer" (`WifiRelayState.UNREACHABLE`) and logs the reason at `info` with the ids; nothing reaches
  `ApiExceptionHandler` as a `500` (ADR 0011, ADR 0003).
- **A use case that needs the device's confirmation to go on** (switch off, delete only after switching off – WR-7,
  WR-8) gets the client's result like a read facade and turns "does not answer" into the exception of its rule in an
  `ensure…` (`WifiRelayNotSwitchedOffException`, `409`) – the client still returns a result, never throws (ADR 0011:
  what the answer means is decided by its caller). A switch that changes no row is a use case anyway (one class per
  change), without a service command and without an event (`WifiRelaySwitchOff`).
- **A response time is measured with `System.nanoTime()`**, never as a difference of `Instant.now()` – the clock can
  jump (WSL). A point in time the caller reports (`queriedAt`) is `Instant.now()` in the read facade, taken once.
- **A read facade calls the client inside its `@Query`, a use case inside its `@Command`** – the transaction (read-only
  or writing) waits up to the client's timeouts (accepted for the one counter, ADR 0011: `open-in-view` holds the
  connection anyway); an unknown aggregate is not asked (the `Optional` of the service first).

## Tests

The details are in skill `backend-testing`; which tests these classes need:

- **A job** gets a unit test (`job/<Name>Test`, Mockito for the use case): it calls the use case with the value it
  computes ("now minus the timeout") – skill `backend-testing`, "Job".
- **A use case with more than one path** – a rule, a lookup, a cleanup – gets a use case test (`use_case/<Name>Test`,
  Mockito for the services): the allowed path, each rejection with its exception, code and "nothing changed", and the
  order of side effects where it matters (`InOrder` in `CustomerDeleteTest`). A use case that only forwards has none.
- A rule a use case enforces reads the database – it also gets an acceptance test `<rule id>_…` in
  `integration/<Aggregate>AcceptanceTest`, both sides of the rule.
- **A read facade that combines, filters or has a precondition** gets a test (`read_facade/<Name>Test`, Mockito for
  the services): what the view contains, the order, each precondition – `DashboardReadFacadeTest`,
  `DeviceReadFacadeTest`, `WorkshopSessionReadFacadeTest`, `WifiRelayReadFacadeTest` (Mockito for the client too).
  One that only forwards has none; the controller test covers it.
- **A client** gets a client test against a fake device (`rest/client/<Name>Test`) – skill `backend-testing`,
  "Client".

## Tests that enforce it

ArchUnit in `core-pos/src/test/java/de/schaffbar/core_pos/architecture/`, part of `mvn -q test`:

| Rule | Test |
| --- | --- |
| use cases are public `@Service` + `@Validated`, have only `process`, which is `@Command` | `UseCaseArchitectureTest` |
| a use case uses no read facade and no `OutboxEventStore` | `UseCaseArchitectureTest.useCasesChangeThroughServices` |
| read facades: only `*ReadFacade` and `*Views` in `read_facade/`, public `@Service` + `@Validated`, every public method `@Query`, no `@Command` called, no use case used | `ReadFacadeArchitectureTest` |
| at most one read facade per controller, named after it, used only by it | `ReadFacadeArchitectureTest` (`controllersUseTheReadFacadeNamedAfterThem`, `readFacadesServeOnlyTheirController`) |
| a controller depends on no bean but use cases and read facades | `DependencyArchitectureTest.controllersKnowOnlyUseCasesAndReadFacades` |
| a job (`job/`) depends on no bean but use cases | `DependencyArchitectureTest.jobsKnowOnlyUseCases` |
| the domain uses no use case and no read facade | `DependencyArchitectureTest.domainDoesNotUseUseCases` |
| a client (`rest.client`) is used only by read facades, use cases and `rest.client` itself – so not by the domain, the services, controllers or jobs | `DependencyArchitectureTest.restClientsAreUsedOnlyByReadFacadesAndUseCases` |
| a client depends on no service, use case, read facade or repository | `DependencyArchitectureTest.restClientsKnowNoServicesUseCasesReadFacadesOrRepositories` |
| fields `private final`, no `UUID` / `String` in public methods, every object parameter `@NotNull` / `@NotEmpty` / `@NotBlank` | `BeanArchitectureTest` |
| a `@Query` writes nothing (also in a lambda) | `QueryCommandArchitectureTest.queriesWriteNothing` |
| the views of a read facade follow the view rules | `DomainArchitectureTest` (`views…`) |

Not checked by ArchUnit: the name of a use case and the order in `process`; the shape of a job (`@Component`, one
`@Scheduled` method, `@Scheduled` only in `job/`, `private final` fields – `BeanArchitectureTest` checks only
`@Service` and `@RestController` –, a property from a `@ConfigurationProperties` record instead of `@Value`) – they
are in this skill and checked when writing and in the review. Neither is the shape of a client (`@Component`, its own
request factory on the injected builder, every failure a result, `System.nanoTime()` for a response time).

## Checklist

- [ ] A change → a use case `<Aggregate><EntityCommand>`, the prefix the aggregate whose state changes; a query → a
      method of the controller's read facade.
- [ ] Use case: `@Service @Validated @RequiredArgsConstructor`, services as `private final @NonNull` fields, one
      `process(…)` with `@Command`, validated value objects (at most two) or a command in, `void` or the new id out.
- [ ] `process`: existence first (a list: all entries), an aggregate found by its state throws the rule's exception,
      then one `ensure…` per rule with its id, then the service call(s); a batch is all or nothing.
- [ ] Job: in `job/`, `<UseCase>Job`, `@Component @RequiredArgsConstructor`, only use cases and its properties
      record as `private final @NonNull` fields (no `@Value`), one `@Scheduled` method that computes the value once
      and calls `process`; a unit test.
- [ ] A property: in the record `<Topic>Properties` (`@Validated`, `@ConfigurationProperties("application.<topic>")`,
      in `job/` – or next to its client in `rest.client`), in `application.yaml` with an environment variable and a
      default; no document names the value, only the property or its environment variable.
- [ ] A call to a device: a client `<Device>Client` in `rest.client` (`@Component`, `RestClient` from the injected
      builder with its own timeouts, no redirects), used by a read facade or use case; a device that does not answer
      is a result, logged at `info`; a client test against a fake device.
- [ ] Read facade: `@Query` on every public method, views out, never a change; a view of its own in
      `<What it shows>Views`, validated, built in `to<View>` helpers; a precondition throws (`404`, `409`, `500` for
      broken data).
- [ ] README entry "Enforced in: … use case" for a new rule; tests as in "Tests"; `mvn -q test` passes.
