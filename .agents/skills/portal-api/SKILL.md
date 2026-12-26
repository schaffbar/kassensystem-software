---
name: portal-api
description: How schaffbar-portal (Angular 22) talks to the schaffbar-backend – the API layer in `src/app/shared/api/<resource>/` (zod schema, `…ApiModel`, `…Request`, `…ApiService` with `httpResource` / `HttpClient`, `parseWith`, fixtures), how to read an endpoint in the Spring controller and turn it into a schema, enums in `shared/models`. Use when adding or changing an endpoint (query or command), adding a field or enum from the backend, when a page says "load failed" because of a schema error, or when reviewing or testing the API layer. The feature side (model, mapper, store) is skill `portal-feature`.
---

# API layer in schaffbar-portal

The backend API exists once, so everything about it lives in one place: `src/app/shared/api/`. Features never see
the API's shapes – they work with their own models, and a mapper translates between the two:

```
backend ──JSON──▶ shared/api/<resource>/            feature (<feature>/)
                    <entity>.api-model.ts ◀──────── <entity>.mapper.ts ──▶ <entity>.model.ts
                    <resource>.api-service.ts ◀──── <entities>.store.ts     (feature model, commands)
                              │                          ▲
                              └──── shared/models/ ──────┘   enums: shared vocabulary of both
```

- **API layer** (`shared/api/<resource>/`, this skill): what goes over the wire. The zod schema validates every
  response at runtime, so a changed backend contract shows up as a clear error instead of `undefined` somewhere in a
  template.
- **Feature** (`<feature>/`, skill `portal-feature`): what the feature works with – its model, its commands, its mapper,
  its store.
- **Shared vocabulary** (`shared/models/`): enums, one file per enum. Used by API models and features alike.

Reference implementations:
[shared/api/rfid-readers/](../../../schaffbar-portal/src/app/shared/api/rfid-readers/) +
[rfid-readers/](../../../schaffbar-portal/src/app/rfid-readers/) (resource + detail resource, enum with `null`, date,
commands with body), [shared/api/rfid-tags/](../../../schaffbar-portal/src/app/shared/api/rfid-tags/) +
[rfid-tags/](../../../schaffbar-portal/src/app/rfid-tags/) (a list joined from three resources: tags, assignments and
users in one mapper).

## Who may import what

| From                                                     | may import `shared/api` | may import `shared/models` |
| -------------------------------------------------------- | ----------------------- | -------------------------- |
| `shared/api/**`                                          | –                       | yes                        |
| mappers, stores, dialog containers                       | yes                     | yes                        |
| components, pages (`*.component.ts`), pipes, their specs | **no** (ESLint)         | yes                        |

Components get feature models from the store and emit commands – they don't know the API exists. ESLint enforces it
(`no-restricted-imports` for `**/shared/api/**` in `eslint.config.js`). The other import boundaries: skill
`portal-feature`.

## Before writing code

Look up the endpoint in the backend
(`../schaffbar-backend/core-pos/src/main/java/de/schaffbar/core_pos/domain/<feature>/web/`):

- `*Controller.java`: path, HTTP method, path variables, query parameter names (camelCase like the Java parameter,
  `customerId`), response status (201 with only a `Location` header = no body).
- `*ApiModel.java`: the response record `…ApiDto` (→ schema) and the request record `…RequestBody` (→ `…Request`).
  Check every field's nullability: without `@NotNull` / `@NotBlank` (or a primitive type) the field can be `null` –
  Jackson always writes `null` fields, so they are **`.nullable()`, never `.optional()`**.

## Files

```
src/app/shared/models/
  rfid-reader-type.ts                   export enum RfidReaderType { … }
src/app/shared/api/
  api-url.ts                            API_URL (`…/api/v1`)
  parse.ts                              parseWith(schema, endpoint)
  <resource>/                           one folder per backend controller (rfid-readers, customers, …)
    <x>.api-model.ts                    like backend XApiModel.java: schemas, …ApiModel, …Request
    <resource>.api-service.ts           …ApiService
    <x>.api-fixtures.ts                 complete, valid test objects with overrides (see "Testing")
```

The model, mapper and store that use it live in the feature (skill `portal-feature`).

Names: folder = the backend path (`rfid-readers`), files `rfid-reader.api-model.ts` / `rfid-readers.api-service.ts`,
class `RfidReadersApiService`, schema `rfidReaderSchema`, type `RfidReaderApiModel`, request
`UpdateRfidReaderRequest`.

- API names follow the **backend**: the folder and the service are named after the controller path
  (`/api/v1/dashboard` → `dashboard/`, `dashboard.api-service.ts`), the model file after the backend `…ApiModel.java`
  (`DashboardApiModel.java` → `dashboard.api-model.ts`), the types inside after its records
  (`ActiveWorkshopUserApiDto` → `ActiveWorkshopUserApiModel`, `UpdateRfidReaderRequestBody` →
  `UpdateRfidReaderRequest`). Feature names follow the **feature**: the dashboard calls the same thing `ActiveUser`.
  The mapper connects them (`toActiveUser`).
- One feature using several controllers injects each of their services in its store (`users` →
  `shared/api/customers/` + `shared/api/dashboard/` for who is in the workshop right now).

## API model

```ts
import * as z from 'zod';

import { RfidReaderType } from '../../models/rfid-reader-type';

export const rfidReaderSchema = z.object({
  id: z.string(),
  macAddress: z.string(),
  type: z.enum(RfidReaderType).nullable(),
  name: z.string().nullable(),
  socketName: z.string().nullable(),
  createdAt: z.iso.datetime(),
});

export type RfidReaderApiModel = z.infer<typeof rfidReaderSchema>;

// ----------------------------------------------------------------------------
// requests

export interface UpdateRfidReaderRequest {
  name: string | null;
  socketName: string | null;
}
```

Java → zod:

| Backend (`…ApiDto`)                   | Schema                                         |
| ------------------------------------- | ---------------------------------------------- |
| `@NotBlank String`, `@NotNull String` | `z.string()`                                   |
| `@NotNull UUID`, ids                  | `z.string()` (ids are opaque)                  |
| `String`                              | `z.string().nullable()`                        |
| `boolean` / `@NotNull Boolean`        | `z.boolean()`                                  |
| `long`, `int`, `@PositiveOrZero long` | `z.number()`                                   |
| `@NotNull Instant`                    | `z.iso.datetime()`                             |
| `LocalDate`                           | `z.iso.date()`                                 |
| enum as `String`                      | `z.enum(RfidReaderType)` (+ `.nullable()`)     |
| `List<X>`                             | `z.array(xSchema)`                             |
| nested record                         | its own schema (`toolUsageSchema`), referenced |

Rules:

- **`import * as z from 'zod'`** – `import { z }` pulls all of zod into the bundle (80 instead of 25 kB gzip). ESLint
  rejects it.
- The schema describes the wire format only: **no `.transform()`, no defaults**. Dates stay strings
  (`z.iso.datetime()` checks the format), `null` stays `null` – converting is the mapper's job.
- The type is always derived: `type XApiModel = z.infer<typeof xSchema>` – never written by hand.
- Unknown fields are dropped by `z.object` – a new backend field breaks nothing.
- Enums come from `shared/models/<enum-name>.ts` (a TypeScript `enum`, values = the backend strings);
  `z.enum(RfidReaderType)` accepts it directly. No enum is defined in an API model.
- Requests are plain interfaces mirroring the backend `…RequestBody` field by field (outgoing data is not
  validated). Missing values are `null`, not optional: `name: string | null`.

## API service

```ts
const RFID_READERS_API_URL = `${API_URL}/rfid-readers`;

@Service()
export class RfidReadersApiService {
  private readonly http = inject(HttpClient);

  // --------------------------------------------------------------------------
  // queries

  rfidReaderResource(id: () => string | null): HttpResourceRef<RfidReaderApiModel | undefined> {
    return httpResource(
      () => {
        const rfidReaderId = id();
        return rfidReaderId ? `${RFID_READERS_API_URL}/${rfidReaderId}` : undefined;
      },
      { parse: parseWith(rfidReaderSchema, 'GET /rfid-readers/{rfidReaderId}') },
    );
  }

  // --------------------------------------------------------------------------
  // commands

  updateRfidReader(rfidReaderId: string, request: UpdateRfidReaderRequest): Observable<void> {
    return this.http.put<void>(`${RFID_READERS_API_URL}/${rfidReaderId}`, request);
  }

  deleteRfidReader(rfidReaderId: string): Observable<void> {
    return this.http.delete<void>(`${RFID_READERS_API_URL}/${rfidReaderId}`);
  }
}
```

General:

- `@Service()` (Angular 22), dependencies via `inject()`. `private readonly http` only if the service has commands or
  one-off checks.
- One constant `<RESOURCE>_API_URL` built from `API_URL` (`shared/api/api-url.ts`) – never from `environment`
  directly.
- Sections `// queries` and `// commands`, separated by the `// ----` line.
- **No JSDoc and no comments on the methods** – name and signature say what a method does
  (`rfidReaderResource(id)`, `updateRfidReader(rfidReaderId, request)`, `getOpenWorkshopSession(customerId)`). If a
  method seems to need an explanation, find a better name. The only comment is one for what the code can't say (why
  a list is reduced to one value, see below).
- The service is stateless: no `subscribe`, no `tap`, no signals, no caching, no error handling (the
  `errorInterceptor` shows HTTP errors, `mutation()` keeps the store alive). No `HttpHeaders` / `Content-Type`.
- No unused methods – an endpoint the portal doesn't call gets no method.

### Errors from the backend

`core/http/error.interceptor.ts` shows every failed request in a snackbar; nothing else in the portal handles HTTP
errors – with one exception below. A success is confirmed by `mutation()` (`successMessage`, skill `portal-feature`,
"Store").

- A rule the backend rejects comes as a problem detail (RFC 9457) with a stable `code`: `409` for a violated rule
  (`RFID_READER_HAS_TOOL_ASSIGNED`), `404` with `RESOURCE_NOT_FOUND`. The interceptor shows the translation
  `shared.errors.<CODE>`.
- **A new code from the backend gets its text in `de.json` and `en.json` in the same change** (backend skill
  `backend-aggregate`, "Where a rule lives"). The text explains what blocks the action and what to do – it fits every
  action that can hit it (deleting and changing the type of a reader share one code).
- Without a code, or for a code without translation, the message depends on the request: `loadFailed` (GET),
  `saveFailed` (others), `serverUnreachable` (no response).
- `detail` is English and meant for the log – never shown.
- **The one way out of the snackbar:** a command whose dialog stays open and shows **every** outcome of its request
  itself passes `withoutErrorSnackbar()` (`shared/api/error-snackbar.ts`, the `HttpContextToken`
  `SHOW_ERROR_SNACKBAR`) as the options of `put` / `post` / `delete` (with query parameters: `{ ...options, params }`);
  the store reads the code with `problemCodeOf(error)` (`shared/api/problem-code.ts`) in the mutation's `onError` and
  the dialog explains it – a hint for the codes it expects, its error box for everything else. Only
  `checkInCustomer` / `checkOutCustomer` (dialogs "Einchecken" / "Auschecken") and `switchOffWifiRelay` /
  `deleteWifiRelay` (dialogs "WLAN-Relais jetzt ausschalten?" / "WLAN-Relais … löschen?", 2026-12-26, issue #51) do
  it; queries, also the dialog's own load, keep the snackbar. Why: one message instead of
  two – the dialog is still open and says it better (decided 2026-12-20, issue #8).

### Queries → `httpResource` + `parseWith`

- Name: `<entity>Resource` / `<entities>Resource` / `<entities>By<Filter>Resource` with the full entity name
  (`toolCertificationsByToolResource`, not `certificationsByToolResource`); a state from the backend path goes in
  front (`GET /workshop-sessions/{customerId}/open` → `openWorkshopSessionResource`).
- Return type spelled out: `HttpResourceRef<XApiModel | undefined>` (`undefined` = not loaded yet / no request).
- **Every resource validates**: `{ parse: parseWith(schema, 'GET /path/{param}') }`. The endpoint label uses the
  Spring path syntax of the controller. A list is `parseWith(z.array(xSchema), …)`.
- `parseWith` logs the endpoint and the zod path (`✖ Invalid input … → at type`) and throws; the resource goes into
  its error state and the page shows its load error. Watch the console when a page says "load failed".
- Parameters are getter functions (`() => string | null`); return `undefined` from the request function while a
  required id is missing. Query parameters go through `{ url, params }`, never string concatenation.
- 200 with an empty body ("nothing there") → `parseWith(xSchema.nullable(), …)`, type
  `XApiModel | null | undefined` – the type says it, no comment needed.
- The backend returns a list where the portal needs one value → validate the list, then pick, with a comment why;
  the name says it (`current<Entity>Resource`):
  ```ts
  currentRfidTagAssignmentResource(customerId: () => string | null): HttpResourceRef<RfidTagAssignmentApiModel | null | undefined> {
    const parseAssignments = parseWith(z.array(rfidTagAssignmentSchema), 'GET /rfid-tag-assignments?customerId');
    return httpResource(
      () => { … },
      // the backend returns a list; the customer has at most one current assignment
      { parse: (response) => parseAssignments(response)[0] ?? null },
    );
  }
  ```
- A resource must be created in an injection context (field initializer, `withProps` of a store) – `httpResource`
  throws otherwise, so no reminder in the code is needed.

### One-off checks → observable + `parseWith`

A read at the time of an action that is not shown on the page (e.g. "does this person still have an open session?")
is a plain observable, validated the same way:

```ts
getOpenWorkshopSession(customerId: string): Observable<WorkshopSessionApiModel | null> {
  return this.http
    .get<unknown>(`${WORKSHOP_SESSIONS_API_URL}/${customerId}/open`)
    .pipe(map(parseWith(workshopSessionSchema.nullable(), 'GET /workshop-sessions/{customerId}/open')));
}
```

Prefix `get…`, plain value parameters. If you are unsure → it is displayed data → resource.

The component can't call it (no `shared/api` in components) – the **store** wraps it and returns only what the
component needs (`canDeleteUser(userId): Observable<boolean>`, skill `portal-feature`).

### Commands → `Observable<void>`

- The signature mirrors the controller: **path variables as plain arguments, the body as `…Request`** –
  `updateRfidReader(rfidReaderId, request)`, `deleteRfidReader(rfidReaderId)`. No command types in `shared/api`.
- Name like the backend action, always verb + entity (`updateRfidReader`, `changeRfidReaderType`,
  `closeWorkshopSession`, `pauseToolCertification`) – also when the feature calls it differently:
  `POST /rfid-tag-assignments` is `requestRfidTagAssignment(request)` in the API, the feature's command stays
  `AssignRfidTagCommand`, the mapper is `toRequestRfidTagAssignmentRequest`.
- `Observable<void>` unless the backend really returns a body **the portal uses** (then validate it like a query).
  201 with only a `Location` header is `void`, 204 too (`POST /tool-certifications/batch` certifies all or nobody); a
  body nobody reads is `void` as well.
- Several commands on the same sub-path → a pure, unexported URL helper after the class
  (`certificationUrl(customerId, toolId)` in `tool-certifications.api-service.ts`).
- **The second argument of `put` / `post` / `patch` is the body.** Without payload pass `{}` – otherwise the options
  end up as the body. DELETE with payload: `{ body: … }`.

## Testing

General patterns (trigger/settle, harnesses, overlays, timers, locale): skill `portal-testing`.

No spec for the API service – it is tested through the store spec (skill `portal-testing`); mapper specs: skill
`portal-feature`.

Store spec (`HttpTestingController`):

- Providers: `provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()`;
  `afterEach(() => { httpMock.verify(); vi.restoreAllMocks(); })`.
- **Test data is typed as API model** (`const reader: RfidReaderApiModel = { … }`) and complete – the schema
  validates it, so a missing field fails the test (that is the point). Expect the mapped value:
  `expect(store.rfidReader()).toEqual(toRfidReader(reader))`.
- Check the body of every command with a request mapper: `expect(update.request.body).toEqual({ name: …, socketName: null })`.
- One test per store that an invalid response becomes a load error:
  `vi.spyOn(console, 'error').mockImplementation(() => undefined)`, flush `[{ id: 'id-1' }]`,
  `expect(store.hasLoadError()).toBe(true)`.

Fixtures: when several specs need the same complex API model (a session with usages), the resource folder gets
`<x>.api-fixtures.ts` with complete, valid objects and overrides:
`workshopSessionFixture({ toolUsageSummaries: [toolUsageSummaryFixture({ running: true })] })`. Simple models are
written inline in the spec.

Component specs use feature models (`createdAt: new Date(…)`) and never API models.

## Adding a resource or an endpoint

1. Backend: controller + `…ApiModel.java` → schema and requests (table above).
2. New enums → `shared/models/<enum-name>.ts`.
3. `shared/api/<resource>/`: api model + api service (+ `<x>.api-fixtures.ts` if several specs need the model).
4. Feature side – model, mapper + spec, store with resource and `mutation()`: skill `portal-feature`.
5. Store spec: test data as complete API models, expectations via the mapper, body checks, one schema-error test.

## Checklist

- [ ] Endpoint checked in controller and `…ApiModel.java` (path, method, params, nullability, response status)
- [ ] Schema: `import * as z`, `.nullable()` for nullable fields, `z.iso.datetime()`, `z.enum(X)` from
      `shared/models`, no transforms; type via `z.infer`
- [ ] Requests mirror `…RequestBody`, `| null` for missing values
- [ ] Service: `API_URL`, every resource with `parseWith`, commands `(pathVariable, request)`, body as 2nd argument,
      no JSDoc
- [ ] No component, page or pipe imports `shared/api` (`npx ng lint`)
- [ ] Store spec: complete API-model test data, body checks, schema-error test
- [ ] Feature side done (skill `portal-feature`), `npm run check` passes
