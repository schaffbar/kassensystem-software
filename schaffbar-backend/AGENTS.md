# schaffbar-backend

The backend of the SchaffBar workshop (`core-pos/`): customers, RFID readers, tags and their assignment, tools with
switch box and WLAN relay, certifications, workshop sessions with usages and billing. Spring Boot 3.5, Java 25, JPA on
PostgreSQL with Flyway, MapStruct, Lombok, Bean Validation. Project overview, glossary (UI ↔ code) and git rules:
`../AGENTS.md`.

## Commands

From `core-pos/` – there is no Maven wrapper:

```bash
mvn -q test                                  # import and line ending check (Spotless) + all tests
mvn -q test -Dtest=CustomerDeleteTest        # one class
mvn -q compile                               # also runs the MapStruct and Lombok processors
mvn -q spotless:apply                        # sorts the imports, removes unused ones, converts CRLF to LF
```

The backend runs on port 5000 (`/api/v1/...`) against PostgreSQL: either `infrastructure/docker-compose.yml`
(postgres + backend + frontend) or from the IDE with `SCHAFFBAR_DS_URL`, `SCHAFFBAR_DS_USERNAME`,
`SCHAFFBAR_DS_PASSWORD` and a git-ignored `application-local.yaml`. **An agent does not start, restart or migrate
the running backend or touch its database** – it says what needs a restart. Requests for manual testing: the Bruno
collection in `core-pos/api/`.

## Skills

The rules below are the short form; the skills in the repo root's `.agents/skills/` have all of them, with examples.
Load the skill before working on its topic, or read its `SKILL.md` if skill loading is unavailable.

| Task                                                                                                            | Skill             |
| --------------------------------------------------------------------------------------------------------------- | ----------------- |
| an aggregate in `domain/<aggregate>/`: entity, commands, events, repository, service, views, where a rule lives | `aggregate`       |
| tests: which level proves what, naming, service / use case / controller tests, integration fixture, ArchUnit    | `backend-testing` |
| a use case in `use_case/` or a read facade in `read_facade/`: name, shape, order of checks, views of their own  | `use-case`        |
| an endpoint: controller, API model, status and error codes, the contract with the portal, the device endpoints  | `rest-api`        |

The skill `business-rule` (repo root, `.agents/skills/business-rule/`) takes one rule from the README to the portal
and names these skills for each step. A skill holds
every rule of its topic – also those the ArchUnit tests check; a changed ArchUnit rule changes its skill in the same
step.

## Architecture

The structure of an aggregate, the use cases, read models, value objects and events: `core-pos/docs/ddd-overview.md`
(German: `ddd-uebersicht.md`). The rules of each aggregate: the `README.md` in its package
(`core-pos/src/main/java/de/schaffbar/core_pos/domain/<aggregate>/README.md`).

```txt
core_pos/
  domain/<aggregate>/   entity (aggregate root, named after the package), inner entities (`RfidTagAssignmentHistory`),
                        *Commands, *Service, *Repository (package-private), *Views, *EventFactory, *PayloadMapper,
                        enums, README.md, web/ (*Controller, *ApiModel)
  use_case/             one class per change (`RfidReaderCreate`, `CustomerDelete`, `WorkshopSessionClose`)
  read_facade/          one class per controller for its queries (`RfidReaderReadFacade`, `DashboardReadFacade`)
  job/                  triggers on a schedule (`@Scheduled`, `SchedulingConfiguration`) – each calls only a use case
                        (`RfidTagAssignmentCancelExpiredJob`); their properties as `@ConfigurationProperties` records
                        (`RfidTagAssignmentProperties`)
  web/<object>/         controllers that belong to no aggregate (*Controller, *ApiModel):
    dashboard/          the overview – who is in the workshop, which tools run
    device/             the endpoints the readers and switch boxes call (`/device/init`, `/counter`, `/card`)
  shared/               used by everyone, knows no feature (ArchUnit `sharedDoesNotDependOnFeatures`) – only the
                        event payloads use the enums and value objects of their aggregate:
    cqrs/               `@Query`, `@Command`
    event/              `SchaffbarEvent`, `EventType`, `outbox/` (`OutboxEventStore`), `payload/`
    exception/          rule exceptions, `ResourceNotFoundException`
    id/                 value objects (`CustomerId`, `MacAddress`, `IpAddress`, …)
    billing/            `BillableDuration`, `BillingTotal`
    time/               `WorkshopTime` – the zone of the workshop (`Europe/Berlin`), `today()`
    validation/         own Bean Validation constraints (`@DateOfBirth`, `@PostalCode`, `@ToolDescription`)
    util/               `StringTo<ValueObject>Converter` for path variables and request parameters
    web/                `ApiExceptionHandler`
```

## Rules

- **An aggregate changes only itself.** A service validates, calls the entity's command method and saves the entity
  together with its events. Everything that needs a second aggregate – a check, a cleanup, an orchestration – is a
  **use case** in `use_case/`; services never call each other. **A controller knows only use cases and read
  facades:** every change goes through a use case, every query through the controller's read facade – also when it
  only forwards to one service. **A job knows only use cases:** a change on a schedule goes through a use case too
  (ArchUnit `jobsKnowOnlyUseCases`).
- **Every state change produces events.** Command methods of the entity return `List<SchaffbarEvent>`, the service
  saves them to the outbox in the same transaction. A new event: `EventType`, payload record in
  `shared/event/payload/`, method in the `*PayloadMapper` and the `*EventFactory`, row in the README's "Domain Events".
- **No foreign keys between aggregates** (`V6__remove_foreign_keys.sql`, DDD): the database does not protect
  references. Deleting something that others point to is a use case that cleans up or rejects (`CustomerDelete`,
  `RfidReaderDelete`, `ToolDelete`).
- **A rule is documented where it lives:** each aggregate README has "Business Rules / Invariants" (with the class
  that enforces it) and "Open Rules" (enforced only in the portal / planned). Implementing a rule moves it from
  "Open Rules" to "Business Rules" – the same change.
- **A violated rule throws a dedicated exception** in `shared/exception/` (`CustomerHasOpenWorkshopSessionException`),
  English message with the ids, static factories for variants (`RfidReaderHasToolAssignedException.delete(id)`). It
  extends `BusinessRuleViolationException` (→ `409` with a stable `code` the portal translates:
  `public static final String CODE`, the class name in UPPER_SNAKE_CASE without `Exception`, shared by its variants)
  or is a `ResourceNotFoundException` (→ `404`, `CODE` `RESOURCE_NOT_FOUND` and the `resource`);
  `shared/web/ApiExceptionHandler` turns them into `ProblemDetail`. Impossible states (broken data, a bug) are an
  `IllegalStateException` (→ `500`).
- **Database changes** only through a new Flyway migration `core-pos/src/main/resources/db/migration/V<next>__<what>.sql`
  – never edit an applied one. `ddl-auto: validate`: entity and migration must match.
- **The API is a contract with the portal** (skill `rest-api`). A field's nullability is its Bean Validation (`@NotNull`, `@NotBlank`)
  – the portal's zod schemas mirror it (skill `api` of the portal). A changed `*ApiModel` or endpoint needs the
  portal's `shared/api` changed too, and a gap from `../docs/aufgaben.md` that is closed is deleted there.

### Use cases and read facades (skill `use-case`)

- A change is a use case in `use_case/`, `<Aggregate><EntityCommand>` with the aggregate whose state changes – also
  when it only forwards; one `process(…)` with `@Command`, returning `void` or the new id. In it: existence first
  (a list: all entries), then the rules with a second aggregate (`ensure…`), then the service call(s); a batch is all
  or nothing.
- A use case is called by a controller or by a job in `job/` (`@Component`, a property from a
  `@ConfigurationProperties` record, one `@Scheduled` method that computes its value – a cutoff from `Instant.now()` –
  and calls the use case with it).
- A query is a method of the controller's read facade in `read_facade/` (one per controller, named after it), `@Query`
  only, returning views – a view of its own over several aggregates in `<What it shows>Views`.

### Controller and API model (skill `rest-api`)

- A controller per aggregate in `domain/<aggregate>/web/` (`/api/v1/<aggregates>`), or `web/<object>/` for one of no
  aggregate; it calls its use cases and its read facade, nothing else. An endpoint is a query or a command; a create
  answers `201` with `Location` or `204`, other commands `204`; path variables and parameters are value objects.
- The `*ApiModel` is a MapStruct mapper with `…ApiDto` responses (ids as `String`, nullability by annotation – the
  portal mirrors it) and `…RequestBody` requests (value objects, the command's constraints).
- Errors: `404` / `409` with a `code` the portal translates (a new code needs its translation in the same change),
  `400` for formats, `500` for bugs – `ApiExceptionHandler`. For `web/device/`, the controller's handled responses
  use `200` and texts from `DeviceMessages`; requests rejected by Spring before the controller runs can use other
  HTTP statuses.

## Code

- Ids are value objects (`CustomerId`, `ToolId`, … in `shared/id/`) in signatures and views; entities store the raw
  `UUID` / `String`.
- A point in time is an `Instant` (UTC). A day or a time of the workshop – today for the age group, the time a device
  shows – is that of `WorkshopTime.ZONE` (`Europe/Berlin`): `WorkshopTime.today()`, `LocalDateTime.now(WorkshopTime.ZONE)`,
  `instant.atZone(WorkshopTime.ZONE)`. Never the zone of the JVM (`LocalDate.now()`, `ZoneId.systemDefault()` – ArchUnit
  `TimeArchitectureTest`), also not in tests that compare with it.
- Spring beans: `@Service` / `@RestController` + `@Validated` + `@RequiredArgsConstructor`, dependencies as
  `private final @NonNull` fields; public methods take no `UUID` or `String` and validate their parameters
  (`@NotNull @Valid CustomerId customerId`) – also a controller's request body; only an optional filter
  (`@RequestParam(required = false)`) may be `null` (ArchUnit `BeanArchitectureTest`). A job is a `@Component` +
  `@RequiredArgsConstructor` with `private final @NonNull` fields as well – its property too: a record
  `<Topic>Properties` with `@Validated` and `@ConfigurationProperties("application.<topic>")` next to the job
  (`job/RfidTagAssignmentProperties`), bound by `@ConfigurationPropertiesScan` on `CorePosApplication`; never `@Value`
  in a job, no constructor of its own (skill `use-case`, "Job").
- Commands and views are records (`*Commands`, `*Views` with a MapStruct `MAPPER`); no public setters on entities.
- `Optional` only as a return type ("maybe nothing there") – never as a parameter or a field. A value that can be
  missing is passed as a nullable parameter, with a comment what `null` means.
- A state without an end is *open* for a session and *running* for a workshop or tool usage – never *active* (skill
  `aggregate`); only the dashboard keeps `active-users` / `active-tools` (23.11.2026).
- `this.` for fields; section comments `// ------…` (ending at column 79) + `// query` / `// command` / `// helper`;
  `// static constructor` above the one `of(…)` of a class, `// static factories` above several named ones
  (exceptions, `SchaffbarEvent`).
- **Every public method of a service, use case or read facade is `@Query` or `@Command`** (`shared/cqrs/`): they
  bring the transaction (`@Query` = `@Transactional(readOnly = true)`, `@Command` = `@Transactional`), so these
  classes never use `@Transactional` themselves. A `@Query` writes nothing – no `@Command`, no entity command, no
  `save` / `delete` of a repository, no `OutboxEventStore`, also not in a lambda (ArchUnit `queriesWriteNothing`); in a
  read-only transaction the change would not be written. Spring Data's `@Query` belongs only to repositories. The one
  `@Transactional` is `OutboxEventStore.save` with `Propagation.MANDATORY`: outside a command's transaction it fails,
  so an event is never saved without its change.
- Comments only for what the code can't say (why, a non-obvious rule); no JavaDoc that repeats a name or signature.

### Formatting

The IntelliJ code style of the project is `core-pos/.idea/codeStyles/Project.xml` – code written outside the IDE must
look as if it had been formatted with it. The build checks imports and line endings (Spotless, `process-sources`); fix
them with `mvn -q spotless:apply`, the rest of the style is not checked.

- **Line endings LF**, never CRLF – also for files saved by IntelliJ on Windows (`.gitattributes`: `eol=lf`).

- **Imports:** single-class imports, never `*`. Four groups, each sorted alphabetically, separated by one blank line:

  ```java
  import static org.assertj.core.api.Assertions.assertThat;      // 1. static imports

  import java.util.List;                                          // 2. java.*, javax.*

  import jakarta.validation.constraints.NotNull;                  // 3. everything else
  import lombok.RequiredArgsConstructor;                          //    (com, jakarta, lombok, org, …)
  import org.springframework.stereotype.Service;

  import de.schaffbar.core_pos.shared.id.CustomerId;              // 4. de.schaffbar.*
  ```

  No unused imports.

- **Line length 160.** The formatter does not keep line breaks: it joins lines up to 160 characters. A `//` at the end
  of a line keeps a call chain or a record header wrapped – one element per line:

  ```java
  return this.rfidReaderRepository.findById(id.getValue()) //
          .map(RfidReaderViews.MAPPER::toRfidReaderView);
  ```

- Braces always (`if`, `for`, `while`, `do`), also around a single statement; `else`, `catch`, `finally` on a new line.
- Blank lines: at most one in a row; one around every field; one after the class header and before the closing brace.
- Parameters and arguments wrap only when the line is too long, not aligned; continuation indent 8.
- A body without content stays on the line: `record CustomerAddressView(…) {}`.
- Member order (IntelliJ "Rearrange code"):
  1. `static final` fields: private, package-private, protected, public; then other static fields: public →
     private; static initializers;
  2. instance fields: `final` before non-`final`, each public → protected → package-private → private; initializers;
  3. constructors;
  4. methods: public static, protected static, package-private static, public, protected, private static,
     package-private, private;
  5. nested enums, interfaces, static classes, classes.

  The sections (`// static constructor`, `// query`, `// command`, `// helper`) fit this order.

## Tests

Skill `backend-testing` has all rules; the short form:

- **Each rule on the lowest level that proves it completely:** value object / entity (no mocks), service (Mockito for
  repository and outbox, real entity and EventFactory), use case (mocked services, one test per path), controller
  (standalone MockMvc), integration, ArchUnit.
- **A rule whose check reads the database** also gets an acceptance test `<rule id>_…` (`r5_`, `ta1_`) in
  `integration/<Aggregate>AcceptanceTest`: `@IntegrationTest`, `SchaffbarFixture` (`given()` / `api()` / `then()`),
  random values from `Scenario`, no cleanup. One PostgreSQL container (Testcontainers) for the whole run – `mvn test`
  needs Docker; the real database is never touched.
- A rejection is checked with its exception, its `code` and that nothing happened. Mockito runs strict – stub per test.
- A format rule (Bean Validation): a controller test `…_is400` per constraint and endpoint. Controller tests run
  with Boot's Jackson configuration (`Json.messageConverter()`) and compare dates with their value.
- Every test has `// given` / `// when` / `// then`; stubs live only in `given…` methods – not in the test, not in
  `@BeforeEach`, not in another helper (ArchUnit `TestArchitectureTest`),
  verifications in `expect…` methods. Follow the skill, not the test next to it.
  Each test creates its own data (no fields): commands from `builder/CommandBuilder`, views from `builder/ViewBuilder`,
  values random (`RandomValues`, `XyzId.random()`) unless the value is the subject of the test.
- **Architecture** is checked by ArchUnit (`architecture/*ArchitectureTest`); every rule is strict (no `freeze(…)`) –
  a violation is fixed, never excepted to make the build pass.

## Definition of done

1. Rule or behaviour in the right place (entity, service or use case), dedicated exception, tests for each path;
   `mvn -q test` passes.
2. The aggregate README updated (rules moved, new events); `core-pos/docs/ddd-overview.md` (and `ddd-uebersicht.md`)
   when a use case, event or aggregate is added.
3. Portal impact named: API change → portal `shared/api`; rule the portal checked so far → it may drop a pure
   pre-check (skill `business-rule`).
4. A finished task deleted from `../docs/aufgaben.md`, a decision with its date in `../docs/entscheidungen.md`;
   nothing committed (`../AGENTS.md`).
5. The report says what was tested, what needs a restart or a migration, and what was not checked.
