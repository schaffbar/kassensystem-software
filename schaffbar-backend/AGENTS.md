# schaffbar-backend

The backend of the SchaffBar workshop (`core-pos/`): customers, RFID readers, tags and their assignment, tools with
switch box and WLAN relay, certifications, workshop sessions with usages and billing. Spring Boot 4.2 (Spring
Framework 7, Jackson 3, Hibernate 7), Java 25, JPA on PostgreSQL with Flyway, MapStruct, Lombok, Bean Validation.
Project overview, glossary (UI ↔ code) and git rules: `../AGENTS.md`.

## Commands

From `core-pos/` – there is no Maven wrapper:

```bash
mvn -q test                                  # import and line ending check (Spotless) + all tests
mvn -q test -Dtest=CustomerDeleteTest        # one class
mvn -q compile                               # also runs the MapStruct and Lombok processors
mvn -q spotless:apply                        # sorts the imports, removes unused ones, converts CRLF to LF
```

`mvn test` needs Docker: the integration tests run against one PostgreSQL container (Testcontainers) – the real
database is never touched.

The backend runs on port 5000 (`/api/v1/...`) against PostgreSQL: either `infrastructure/docker-compose.yml`
(postgres + backend + frontend) or from the IDE with `SCHAFFBAR_DS_URL`, `SCHAFFBAR_DS_USERNAME`,
`SCHAFFBAR_DS_PASSWORD` and a git-ignored `application-local.yaml`. **An agent does not start, restart or migrate
the running backend or touch its database** – it says what needs a restart. Requests for manual testing: the Bruno
collection in `core-pos/api/`.

## Skills

The skills `backend-*` in `.agents/skills/` of the repo root have the rules of their topic with examples – load the
skill before working on its topic. This file holds only what applies to every file of the backend or to several
skills.

| Skill | Task |
| --- | --- |
| `backend-aggregate` | an aggregate in `domain/<aggregate>/`: entity, commands, events, repository, service, views, where a rule lives, exceptions, the aggregate README |
| `backend-use-case` | a use case in `use_case/`, a job in `job/` or a read facade in `read_facade/`: name, shape, order of checks, views of their own |
| `backend-rest-api` | an endpoint: controller, API model, status and error codes, the contract with the portal, the device endpoints |
| `backend-testing` | tests: which level proves what, naming, service / use case / controller tests, integration fixture, ArchUnit |

The skill `business-rule` takes one rule from the README to the portal and names these skills for each step. A skill
holds every rule of its topic – also those the ArchUnit tests check; a changed ArchUnit rule changes its skill in the
same step. Every ArchUnit rule is strict – a violation is fixed, never excepted to make the build pass.

## Architecture

The structure of an aggregate, the use cases, read models, value objects and events: `core-pos/docs/ddd-overview.md`.
The rules of each aggregate: the `README.md` in its package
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
  rest/client/          the clients of devices (ADR 0011) – Spring's `RestClient` from the injected builder, used only
                        by read facades and use cases (`WifiRelayClient` asks a WLAN relay for its state); their
                        properties next to them (`WifiRelayProperties`)
  web/<object>/         controllers that belong to no aggregate (*Controller, *ApiModel):
    dashboard/          the overview – who is in the workshop, which tools run
    device/             the endpoints the readers and switch boxes call (`/device/init`, `/counter`, `/card`)
  shared/               used by everyone, knows no feature (ArchUnit `sharedDoesNotDependOnFeatures`) – only the
                        event payloads use the enums and value objects of their aggregate:
    cqrs/               `@Query`, `@Command`
    event/              `SchaffbarEvent`, `EventType`, `outbox/` (`OutboxEventStore`), `payload/`
    exception/          rule exceptions, `ResourceNotFoundException`
    id/                 value objects (`CustomerId`, `MacAddress`, `IpAddress`, …)
    billing/            `BillableDuration`, `BillingTotal`, `BillingUnit`
    time/               `WorkshopTime` – the zone of the workshop (`Europe/Berlin`), `today()`
    validation/         own Bean Validation constraints (`@DateOfBirth`, `@PostalCode`, `@ToolDescription`)
    util/               `StringTo<ValueObject>Converter` for path variables and request parameters
    web/                `ApiExceptionHandler`, `ApiResponseValidationAdvice` (checks every response of the portal API
                        against its `…ApiDto`)
```

## Database

- Changes only through a new Flyway migration `core-pos/src/main/resources/db/migration/V<next>__<what>.sql` – never
  edit an applied one. `ddl-auto: validate`: entity and migration must match.
- When changing the schema, check `core-pos/data/users.sql` and `core-pos/data/seed.mjs` and update them as needed;
  also check the API seeder when changing an API or business rule it uses. Keep their example data aligned, except for
  the documented API limitations and extra RFID data. Validate changes against a disposable database, never the running
  deployment; run `node --test core-pos/data/seed.test.mjs` from `schaffbar-backend/` when changing the API seeder.
- **No foreign keys between aggregates** (`V6__remove_foreign_keys.sql`, DDD): the database does not protect
  references. Deleting something that others point to is a use case that cleans up or rejects (`CustomerDelete`,
  `RfidReaderDelete`, `ToolDelete`).

## Code

- A point in time is an `Instant` (UTC). A day or a time of the workshop – today for the age group, the time a device
  shows – is that of `WorkshopTime.ZONE` (`Europe/Berlin`): `WorkshopTime.today()`, `LocalDateTime.now(WorkshopTime.ZONE)`,
  `instant.atZone(WorkshopTime.ZONE)`. Never the zone of the JVM (`LocalDate.now()`, `ZoneId.systemDefault()` – ArchUnit
  `TimeArchitectureTest`), also not in tests that compare with it.
- `Optional` only as a return type ("maybe nothing there") – never as a parameter or a field. A value that can be
  missing is passed as a nullable parameter, with a comment what `null` means.
- `this.` for fields; section comments `// ------…` (ending at column 79) + `// query` / `// command` / `// helper`;
  `// static constructor` above the one `of(…)` of a class, `// static factories` above several named ones
  (exceptions, `SchaffbarEvent`).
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

## Definition of done

1. Rule or behaviour in the right place (entity, service or use case), dedicated exception, tests for each path
   (skill `backend-testing`); `mvn -q test` passes.
2. The aggregate README updated (each rule's "Enforced in", new events); `core-pos/docs/ddd-overview.md` when a
   use case, event or aggregate is added.
3. Portal impact named: API change → portal `shared/api`; rule the portal checked so far → it may drop a pure
   pre-check (skill `business-rule`).
4. A decision with its date where `../AGENTS.md` ("Decisions") puts it; nothing committed (`../AGENTS.md`).
5. The report says what was tested, what needs a restart or a migration, and what was not checked.
