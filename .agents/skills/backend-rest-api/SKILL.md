---
name: backend-rest-api
description: How the HTTP side of the core-pos backend is built and answers – REST controllers in `domain/<aggregate>/web/` and `web/<object>/` (paths, methods, status codes, value objects as path variables and request parameters, one endpoint = one query or one command), the `*ApiModel` (MapStruct mapper, `…ApiDto` responses with ids as strings, `…RequestBody` requests with value objects, nullability as the contract with the portal, checked on every response before it is sent – `ApiResponseValidationAdvice`), the error answers (`ResourceNotFoundException` → 404, `BusinessRuleViolationException` → 409 with its `code`, format errors → 400, bugs → 500 – `ApiExceptionHandler`, `ProblemDetail`, the translation in the portal), and the device endpoints in `web/device/` (the firmware's contract, `*Response` records, always 200 with a text from `DeviceMessages`). Use when adding or changing an endpoint, a request or response field, a status code or an error code, when an exception has to reach the portal or a device, when a device answer changes, when a response answers `500` because it breaks its `…ApiDto`, or when reviewing a controller or an API model.
---

# The REST API of core-pos

Two kinds of clients call the backend, each with its own contract:

| Client | Controllers | Contract | Errors |
| --- | --- | --- | --- |
| the portal (staff at the counter) | `domain/<aggregate>/web/<Aggregate>Controller`, `web/<object>/<Object>Controller`, path `/api/v1/…` | JSON as the `…ApiDto` / `…RequestBody` records; the portal's zod schemas mirror them (portal skill `portal-api`) | `ProblemDetail` (RFC 9457) with a stable `code` the portal translates |
| the devices (RFID readers, switch boxes) | `web/device/DeviceController`, path `/device/…` | the firmware's field names, unchanged since the firmware cannot change with the backend | always `200`, the text for the display in the body |

The other way round, **the backend calls devices** (the WLAN relays) – not through a controller, but through a client in
`rest.client` that a read facade or use case calls (`WifiRelayClient`; skill `backend-use-case`, "Client"; ADR 0011).
An endpoint that reports what a device answered is an ordinary query of the portal: a device that does not answer is
its result with `200` (`GET /wifi-relays/{id}/state` → `"state": "UNREACHABLE"`), not an error status – `404` stays
for the unknown id, before any device is asked. A command whose device does not confirm the change answers `409` with
the code of its rule (`PUT /wifi-relays/{id}/switch-off` → `WIFI_RELAY_NOT_SWITCHED_OFF`, WR-7): the requested change
did not happen – never a `502` / `504`, which would be a fourth kind of error (ADR 0003; decided 2026-12-26, issue
#51).

A controller only translates between HTTP and the application: a change goes to a use case, a query to its read
facade (skill `backend-use-case`) – never a service, no logic of its own beyond choosing which call to make.

Reference implementations: `domain/rfid_reader/web/` (`RfidReaderController`, `RfidReaderApiModel`) – query, filter,
create with `Location`, update, change of one field, delete; `shared/web/ApiExceptionHandler`,
`shared/web/ApiResponseValidationAdvice`; `web/device/`
(`DeviceController`, `DeviceApiModel`, `DeviceMessages`).

## Controller

```java
@Validated
@RestController
@RequiredArgsConstructor
@RequestMapping(path = "/api/v1/rfid-readers")
public class RfidReaderController {

    private final @NonNull RfidReaderReadFacade rfidReaderReadFacade;

    private final @NonNull RfidReaderCreate rfidReaderCreate;

    private final @NonNull RfidReaderUpdate rfidReaderUpdate;

    // ------------------------------------------------------------------------
    // query

    @GetMapping(value = "/{rfidReaderId}", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<RfidReaderApiDto> getRfidReader(@PathVariable @NotNull @Valid RfidReaderId rfidReaderId) {
        RfidReaderApiDto rfidReader = this.rfidReaderReadFacade.getRfidReader(rfidReaderId) //
                .map(RfidReaderApiModel.MAPPER::toRfidReaderApiDto) //
                .orElseThrow(() -> ResourceNotFoundException.rfidReader(rfidReaderId));

        return ResponseEntity.ok(rfidReader);
    }

    // ------------------------------------------------------------------------
    // command

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Void> createRfidReader(@RequestBody @NotNull @Valid CreateRfidReaderRequestBody requestBody) {
        RfidReaderId rfidReaderId = this.rfidReaderCreate.process(requestBody.macAddress());
        URI location = URI.create("/api/v1/rfid-readers/" + rfidReaderId.getValue());

        return ResponseEntity.created(location).build();
    }

    @PutMapping(value = "/{rfidReaderId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Void> updateRfidReader( //
            @PathVariable @NotNull @Valid RfidReaderId rfidReaderId, //
            @RequestBody @NotNull @Valid UpdateRfidReaderRequestBody requestBody //
    ) {
        UpdateRfidReaderCommand command = RfidReaderApiModel.MAPPER.toUpdateRfidReaderCommand(rfidReaderId, requestBody);
        this.rfidReaderUpdate.process(command);

        return ResponseEntity.noContent().build();
    }

}
```

### Where and what

- **One controller per aggregate**, `domain/<aggregate>/web/<Aggregate>Controller`, path `/api/v1/<aggregate in kebab
  case, plural>` (`/api/v1/rfid-readers`, `/api/v1/tool-certifications`). An inner entity gets a sub-path of its
  aggregate and a query in the same read facade – no controller of its own (`GET /rfid-tag-assignments/history`).
- A controller of **no aggregate** is `web/<object>/<Object>Controller`, path `/api/v1/<object>`
  (`DashboardController`, `/api/v1/dashboard`). A new one that the portal calls is added to `basePackages` of
  `ApiExceptionHandler` **and** of `ApiResponseValidationAdvice` – both lists stay equal –, else its errors become
  Spring's default answers and its responses go out unchecked.
- `@Validated` `@RestController` `@RequiredArgsConstructor` `@RequestMapping(path = …)`, `public class`; the
  dependencies are `private final @NonNull` fields – **its read facade and its use cases, no other bean**. A
  controller without queries has no read facade (`WorkshopUsageController`; skill `backend-use-case`, "Read
  facade").
- Sections `// query` and `// command`; a section only exists when it has content.
- Every handler returns `ResponseEntity<…>` and names its media type: `produces = MediaType.APPLICATION_JSON_VALUE`
  on a query, `consumes = …` on a command with a body.

### Paths and methods

- **An endpoint is a query or a command, never both** (no "get or create" – the device endpoints are the exception,
  below).
- **Queries:** `GET /` (the list, with optional filters), `GET /{id}`, `GET /{id}/<part>` or `GET /<sub-resource>`
  (`/history`). A state of an aggregate that the portal knows by another id is a path of its own:
  `GET /workshop-sessions/{customerId}/open` – the counter knows the person, not the session.
- **Commands:** the path names what is changed – the aggregate, by its id or by the reference the caller knows; the
  body carries the values, and there is no body when there are no values. Reason: the path alone says what a command
  touches (log, Bruno, a clear `404`), as for every other aggregate (decided 11.12.2026). An aggregate that is created,
  or found only by its state (`PUT /rfid-tag-assignments/assign` – the one waiting request, TA-3), has no id in the
  path.

  | Change | Method and path | Example |
  | --- | --- | --- |
  | create one | `POST /` with body | `POST /rfid-readers` |
  | create several at once (all or nothing) | `POST /batch` with body | `POST /tool-certifications/batch` |
  | change the aggregate's own fields | `PUT /{id}` with body | `PUT /customers/{customerId}` |
  | set a part | `PUT /{id}/<part>` with body, or the reference in the path | `PUT /customers/{customerId}/contact`, `PUT /tools/{toolId}/rfid-reader/{rfidReaderId}` |
  | an action without values | `PUT /{id}/<verb>`, no body | `PUT /workshop-sessions/{customerId}/close`, `…/pause` |
  | change one field with a rule of its own | `PATCH /{id}/<field>` with body – the one `PATCH`, it stays (decided 23.11.2026) | `PATCH /rfid-readers/{rfidReaderId}/type` |
  | add entries to a list | `POST /{id}/<list>` with body | `POST /tools/{toolId}/instructors` |
  | remove entries, clear a part | `DELETE /{id}/<list>` with body, `DELETE /{id}/<part>` | `DELETE /tools/{toolId}/instructors`, `DELETE /tools/{toolId}/wlan-relais` |
  | delete | `DELETE /{id}` | `DELETE /rfid-readers/{rfidReaderId}` |
  | delete without a precondition the rule normally needs (staff chose it) | `DELETE /{id}?force=true` | `DELETE /wifi-relays/{wifiRelayId}?force=true` – „Trotzdem löschen“, WR-8 |

- An aggregate addressed by two references instead of an id has both in the path:
  `PUT /tool-certifications/customers/{customerId}/tools/{toolId}/pause`.
- **The one exception: check-in and check-out** – `PUT /workshop-usages/{customerId}/check-in` and
  `PUT /workshop-usages/{customerId}/check-out`, no body, `204`, instead of "create one: `POST /`" and the entity
  command (`stop()`) as the verb. Why: check-in and check-out are the pair of actions the counter and the gates do for
  a person – named as in the UI, the person in the path like `PUT /workshop-sessions/{customerId}/close`, although
  check-in creates the visit (decided 2026-12-20, issue #8).
- **Query parameters in camelCase** (`?customerId=`, `?rfidTagId=`), path segments in kebab case.

### Parameters

- **`@PathVariable` and `@RequestParam` are value objects** – `@PathVariable @NotNull @Valid RfidReaderId
  rfidReaderId`, never `UUID` or `String` converted by hand. Each value object used so has a
  `StringTo<ValueObject>Converter` (`@Component`) in `shared/util/`; nothing is added for later.
- **An optional filter** is `@RequestParam(required = false) @Valid MacAddress macAddress`, the only parameter that
  may be `null`; the controller chooses the read facade method with `nonNull(…)`. A list filtered to one entry is
  still a list: `getRfidReader(macAddress).stream().toList()`.
- **A forced delete** is `@RequestParam(defaultValue = "false") boolean force` – the ordinary `DELETE /{id}` stays
  without anything, visible in the log and in Bruno like the path; a primitive needs no `@NotNull`, a value that is no
  boolean answers `400` (decided 2026-12-26, issue #51).
- **The body** is `@RequestBody @NotNull @Valid <Name>RequestBody`. The id comes from the path, never from the body;
  the API model puts both into the command (`toUpdateRfidReaderCommand(rfidReaderId, requestBody)`). A use case that
  takes value objects gets them straight from the body (`requestBody.macAddress()`).

### Status codes

| Answer | When |
| --- | --- |
| `200` with body | a query; a list may be empty (`[]`); a state that may not exist answers `200` with an empty body (`getOpenWorkshopSession`, a comment says so) |
| `201` with `Location` | a create whose new resource has a `GET /{id}` – `Location` points there |
| `204` | every other command; a create without such a `GET` (found by something else: `POST /rfid-tag-assignments`; several: `/batch`) |
| `404` | the resource of the path does not exist: the read facade's `Optional` → `orElseThrow(() -> ResourceNotFoundException.<resource>(id))` in the controller, or a use case that does not find a referenced aggregate |
| `409` | a rule – thrown by the use case, the service or the entity |
| `400` | a format: a value object the converter or Jackson rejects, a constraint of the request body, a missing parameter |
| `500` | a bug or broken data (`IllegalStateException`), without details |

## API model

```java
@Mapper(unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface RfidReaderApiModel extends ValueObjectMapper {

    RfidReaderApiModel MAPPER = Mappers.getMapper(RfidReaderApiModel.class);

    // ------------------------------------------------------------------------
    // mapping view to response

    @Mapping(target = "id", source = "id.value")
    @Mapping(target = "macAddress", source = "macAddress.value")
    RfidReaderApiDto toRfidReaderApiDto(RfidReaderView rfidReader);

    // ------------------------------------------------------------------------
    // mapping request body to command

    UpdateRfidReaderCommand toUpdateRfidReaderCommand(RfidReaderId id, UpdateRfidReaderRequestBody requestBody);

    // ------------------------------------------------------------------------
    // response

    record RfidReaderApiDto( //
            @NotBlank String id, //
            @NotBlank String macAddress, //
            RfidReaderType type, //
            String name, //
            String socketName, //
            @NotNull Instant createdAt //
    ) {}

    // ------------------------------------------------------------------------
    // request body

    record UpdateRfidReaderRequestBody( //
            String name, //
            String socketName //
    ) {}

}
```

- `<Aggregate>ApiModel` (or `<Object>ApiModel`) next to the controller: a MapStruct `@Mapper(unmappedTargetPolicy =
  ReportingPolicy.ERROR)` interface extending `ValueObjectMapper`, with `MAPPER`, the mapping methods and the records.
  Sections `// mapping view to response`, `// mapping request body to command`, `// response`, `// request body`.
- **A response** is a record `<What>ApiDto`. It carries **no value object and no `UUID`**: ids and values are
  `String` (`@Mapping(target = "id", source = "id.value")`; a `Set<CustomerId>` maps with `ValueObjectMapper.toValue`),
  enums their enum type, dates `Instant` / `LocalDate` – Jackson writes them as ISO strings (`"2026-11-22T09:15:00Z"`,
  `"1990-01-31"`). A nested part is a record of its own (`CustomerAddressApiDto`).
- **JSON with the Jackson 3 defaults** – `application.yaml` sets no `spring.jackson.*` (decided 2026-12-17, with the
  migration to Spring Boot 4): fields in alphabetical order, dates and durations as ISO strings, unknown fields
  ignored, `null` for a primitive rejected. Why: the portal reads the fields by name (zod) and the request bodies take
  value objects, so nothing depends on the old defaults of Jackson 2. A setting there is also added to `support/Json`
  (skill `backend-testing`, "Controller").
- **A request** is a record `<Change>RequestBody`. It takes value objects (their `@JsonCreator` reads and checks the
  JSON value – a broken one answers `400`) and enums, and carries the same constraints as the command, so the
  controller answers `400` before a use case runs: a shared constraint (`@PostalCode`, `@ToolDescription`) is used on
  both, never copied. A primitive (`boolean clubMember`) is required: missing or `null` answers `400`
  (`FAIL_ON_NULL_FOR_PRIMITIVES`), it never falls back to `false` or `0`.
- **The annotations are the contract.** A response field without `@NotNull` / `@NotBlank` (or a primitive) can be
  `null`, and Jackson writes it as `null` – the portal's schema has it `.nullable()`. Making a field nullable,
  renaming or removing one is a change of the contract (below).
- **The annotations are checked before a response is sent.** `shared/web/ApiResponseValidationAdvice` (a
  `ResponseBodyAdvice` with the `basePackages` of `ApiExceptionHandler`) validates every body of the portal API – a
  single `…ApiDto` as is, a list element by element, an empty body (`ResponseEntity.ok(null)`) not at all; a
  violation answers `500` (see "Errors"). Why: a broken response was only noticed in the portal, where zod rejects it
  and the bug is searched in the wrong place – now the backend log names endpoint, field and value (decided
  16.12.2026, issue #33). A `null` element of a list body is a violation too (`[1] must not be null`, `500`): the
  portal's `z.array(…)` rejects it, and passing it to `Validator.validate(null)` would throw an
  `IllegalArgumentException`, which `ApiExceptionHandler` answers with `400` (decided 17.12.2026). So the annotations
  of an `…ApiDto` say exactly what the portal relies on:
  - **a nested `…ApiDto` carries `@Valid`**, else it is not checked: `@NotNull @Valid CustomerAddressApiDto address`;
    in a list on the type argument, as in the views – `@NotNull List<@Valid @NotNull WorkshopUsageApiDto>`;
  - the elements of a collection of values carry their constraint too: `@NotNull Set<@NotBlank String> instructors`;
  - **a number that can be `0` is `@PositiveOrZero`**, never `@Positive` – a usage closed in its first second has 0
    minutes and 0 units;
  - **no response constraint depends on the clock** – no `@PastOrPresent`, `@Past`, `@Future` on an `…ApiDto` (they
    stay on the views). Why: they compare with the JVM's clock at the moment of the answer, and a clock step back
    would turn the session at the counter into a `500` (decided 17.12.2026).
- MapStruct maps by name; a field the mapping cannot fill is a compile error (`ReportingPolicy.ERROR`), so a new view
  field cannot silently be missing in the response.

## Errors

Where a rule lives and how its exception is written (message, `CODE`, static factories): skill `backend-aggregate`,
"Where a rule lives". This is what the portal gets:

| Situation | Thrown | Answer |
| --- | --- | --- |
| an id or reference that does not exist | `ResourceNotFoundException.<resource>(id)` | `404`, `code: RESOURCE_NOT_FOUND`, `resource` (`RFID_READER`) |
| a violated rule | a subclass of `BusinessRuleViolationException` (`RfidReaderHasToolAssignedException.delete(id)`) | `409`, its `code` (`RFID_READER_HAS_TOOL_ASSIGNED`) |
| a format | Bean Validation, a value object (`IllegalArgumentException`), Spring (unreadable body, wrong parameter) | `400`, no `code` |
| a bug, broken data | `IllegalStateException` with the ids | `500`, `detail: "Unexpected error"` |
| a response that breaks its `…ApiDto` | `IllegalStateException` from `ApiResponseValidationAdvice` – the message names method and path, and per violation the field as path in the body (`[2].email`, `workshopUsages[0].durationInMinutes`), the constraint and the value | `500`, `detail: "Unexpected error"`; logged once by `ApiExceptionHandler` |

- **`shared/web/ApiExceptionHandler`** (`@RestControllerAdvice` for `domain` and `web.dashboard`, extends Spring's
  `ResponseEntityExceptionHandler`, which answers Spring's own `400`s) turns them into `ProblemDetail`
  (`application/problem+json`). It logs `404`, `409` and its own `400`s at `info`, a `500` at `error` with the stack
  trace; the `500` answer carries no detail of the exception.
- **The `code` is part of the API.** The portal's error interceptor shows the translation `shared.errors.<CODE>` from
  `de.json` and `en.json` (portal skill `portal-api`, "Errors from the backend"); without one it shows a general
  message. **A new or renamed code gets its translation in the portal in the same change** – a text that says what
  blocks the action and what to do, fitting every variant of the exception.
- `detail` is English and for the log – the portal never shows it.
- Never a generic exception (`RuntimeException`, `Exception`) and never a `ResponseEntity` with an error status built
  by hand – the exception decides the answer.

## Device endpoints (`web/device/`)

`/device/init`, `/device/counter`, `/device/card` – the firmware of the readers calls them; the firmware cannot be
changed together with the backend, so **the fields and answers are a contract**:

- **The firmware's names**, as `String`: requests `InitRequestBody(MACADDR)`, `RfidTagRequestBody(MACADDR, RFID)`,
  `DeviceCardRequestBody(DEVUSECASE, MACADDR, RFID)`; responses `InitResponse`, `CounterResponse`,
  `DeviceCardResponse` with the firmware's fields (`STATE`, `ERROR`, `ICON`, `CUSTOMERNAME`, …) – `*Response`
  records with private `@Builder` and static factories named after the answer (`enterOk`, `errorNoAccess`,
  `errorWithoutUseCase`), not `…ApiDto`.
- The controller converts the strings to value objects (`MacAddress.of(requestBody.MACADDR())`) **inside its `try`**.
- **Always `200`**, also for a refusal and for an error: a refusal answers with a text from **`DeviceMessages`**
  (German, short – it fits the display); an unexpected error, broken data (an assignment whose customer does not
  exist is an `IllegalStateException`) or a broken request (a MAC address the value object rejects, a blank tag)
  answers `DeviceMessages.UNEXPECTED`, never Spring's `500`. So `web/device/` is not in
  `ApiExceptionHandler`.
- **`DeviceMessages.BY_CODE`** has a text for every code a use case behind `/device/*` can throw; a new rule that a
  device can hit gets its entry and its device test in the same change. Fixed texts (`UNKNOWN_RFID_READER`,
  `WRONG_RFID_READER`, `RFID_READER_WITHOUT_TYPE`, `NO_TOOL`, …) are constants there, never literals in the controller.
- **One endpoint may change and answer** – `/device/card` checks in and returns the stay. The change is a use case,
  the answer comes from `DeviceReadFacade` after it (skill `backend-use-case`): a use case returns no view.
- Logging: a refusal at `info`, an unexpected error at `error` with the stack trace.
- Times on the display are those of the workshop (`WorkshopTime.ZONE`), never of the JVM.

## The contract with the portal

A change of an endpoint or an `*ApiModel` is a change of the portal too – in the same step:

- the portal's `shared/api/<resource>/` (zod schema, `…ApiModel`, `…Request`, API service) and its feature (portal
  skills `portal-api`, `portal-feature`);
- a new error code: its translation (`shared.errors.<CODE>`, `de.json` and `en.json`);
- the request in the Bruno collection (`core-pos/api/<folder>/`, one folder per controller, also `dashboard/` and
  `device/`) for manual testing – every endpoint has one.

Backend and portal are deployed together; an agent does not deploy – it says that both need it.

## Tests

The details are in skill `backend-testing` ("Controller", "Integration tests"); what an endpoint needs:

- **A controller test for every endpoint** (`domain/<aggregate>/web/<Aggregate>ControllerTest`, standalone
  `MockMvcTester` with the converters, `Json.messageConverter()`, `ApiExceptionHandler` and
  `ApiResponseValidationAdvice` – so every success test also proves that its response meets its `…ApiDto`): the
  success with status and every JSON field the portal reads (dates compared with their value), a filter with and
  without a match, `404` with `ResourceNotFoundException.CODE` and `resource`, `400` for an invalid value object and
  per constraint of the body (`<endpoint>_with<WhatIsWrong>_is400`), and the code of each rejection the use case can
  throw.
- **The device endpoints** are tested in `integration/device/` – one class per reader type, the whole answer compared
  field by field; a changed answer changes these tests in the same step.
- `shared/web/ApiResponseValidationAdviceTest` proves the check: a valid body is sent, a broken field, list element,
  `null` list element, nested part and element of a nested list answer `500`, an empty body passes, a controller
  outside the packages is not checked, and the message names endpoint, field and value. A changed constraint of an
  `…ApiDto` is proven in the controller test of its endpoint (`getOpenWorkshopSession_usageClosedInItsFirstSecond_isSent`
  for `@PositiveOrZero`).
- `shared/web/ApiExceptionHandlerTest` proves the mapping of each kind, with the literal `RESOURCE_NOT_FOUND` as the
  contract with the portal.

## Tests that enforce it

ArchUnit in `core-pos/src/test/java/de/schaffbar/core_pos/architecture/`, part of `mvn -q test`:

| Rule | Test |
| --- | --- |
| controllers live in `domain.<aggregate>.web` or `web.<object>` | `DependencyArchitectureTest.controllersLiveInAWebPackage` |
| a controller depends on no bean but use cases and read facades; at most one read facade, named after it | `DependencyArchitectureTest.controllersKnowOnlyUseCasesAndReadFacades`, `ReadFacadeArchitectureTest` |
| controllers are public and `@Validated`, fields `private final`, no `UUID` / `String` parameters, every object parameter `@NotNull` (except an optional filter) | `BeanArchitectureTest` |
| `@PathVariable` / `@RequestParam` are never `UUID` or `String` | `BeanArchitectureTest.pathVariablesAndRequestParamsAreValueObjects` |
| responses carry values as `String`, no value object | `ValueObjectArchitectureTest.responsesCarryValuesAsStrings` |
| every MapStruct mapper (also the API models) fails on an unmapped target | `DomainArchitectureTest.mappersFailOnUnmappedTargets` |
| the domain does not know the API models | `DependencyArchitectureTest.domainDoesNotKnowTheApi` |
| an exception is a `ResourceNotFoundException` or a `BusinessRuleViolationException` and declares its `CODE`; no generic exceptions | `ExceptionArchitectureTest` |

Not checked by ArchUnit: paths, methods and status codes, the sections, the Bruno collection, the portal's
translation, `@Valid` on a nested `…ApiDto` (no rule, decided 17.12.2026: four fields, rarely a new one, and ArchUnit
does not see an annotation on a type argument; the advice test proves the cascade) – they are in this skill and in
the review.

## Checklist

- [ ] Endpoint in the controller of its aggregate (or `web/<object>/`), a query or a command, method and path as in
      the table; query parameters in camelCase.
- [ ] Path variables and parameters as value objects with converter; body `@NotNull @Valid`, the id from the path.
- [ ] Status: `200` / `201` + `Location` / `204`; `404` from the controller or the use case, `409` from the rule.
- [ ] API model: `…ApiDto` with strings, enums, `Instant` / `LocalDate`, nullability by annotation; `@Valid` on a
      nested `…ApiDto` (`List<@Valid @NotNull …ApiDto>`), `@PositiveOrZero` for a number that can be `0`, no
      constraint on the clock; `…RequestBody` with value objects and the command's constraints; mapping in MapStruct.
- [ ] A new `web/<object>/` controller of the portal: in `basePackages` of `ApiExceptionHandler` and
      `ApiResponseValidationAdvice`.
- [ ] New error code: translation in the portal (`de.json`, `en.json`); reachable from a device: `DeviceMessages`.
- [ ] Device endpoint: firmware names, always `200`, texts from `DeviceMessages`, device tests changed with it.
- [ ] Portal `shared/api` and feature, Bruno in the same step; controller tests;
      `mvn -q test` passes.
