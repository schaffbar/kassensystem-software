# RfidReader

**Aggregate Root:** `RfidReader`

**Identity:** `RfidReaderId` (UUID)

## Attributes

| Field | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID` | PK |
| `macAddress` | `String` | `@NotBlank`, `@Column(unique = true)` |
| `type` | `RfidReaderType` | optional enum |
| `name` | `String` | optional, unique ignoring case (R-6) |
| `socketName` | `String` | optional |
| `createdAt` | `Instant` | `@NotNull` |
| `updatedAt` | `Instant` | `@Version` |

**Enum:** `RfidReaderType`

| Value | Code | Purpose |
| --- | --- | --- |
| `RFID_TAG_REGISTER` | `A` | Registers new RFID tags |
| `RFID_TAG_ASSIGNER` | `C` | Assigns RFID tags to customers |
| `GATE_KEEPER_IN` | `GI` | Workshop entry gate |
| `GATE_KEEPER_OUT` | `GO` | Workshop exit gate |
| `SWITCH_BOX` | `S` | Controls tool power (paired with Tool) |

## Commands

| Command | Fields | Use case |
| --- | --- | --- |
| _(create, no command)_ | macAddress (`MacAddress`) | `RfidReaderCreate` |
| `UpdateRfidReaderCommand` | id (`RfidReaderId`), name, socketName | `RfidReaderUpdate` |
| `ChangeRfidReaderTypeCommand` | id (`RfidReaderId`), type (`RfidReaderType`) | `RfidReaderChangeType` |
| _(delete, no command)_ | id (`RfidReaderId`) | `RfidReaderDelete` |

## Business Rules / Invariants

- **R-1** – `macAddress` must be unique across all RFID readers
  - Enforced in: `RfidReaderService.createRfidReader()` (`MacAddressAlreadyUsedException`, `409`), DB unique constraint
- **R-2** – `macAddress` must not be blank
  - Enforced in: `MacAddress` value object, Bean Validation
- **R-3** – The type of an RFID reader of type `SWITCH_BOX` cannot be changed while a tool is assigned to it
  - Enforced in: `RfidReaderChangeType` use case
- **R-5** – An RFID reader that is assigned to a tool cannot be deleted
  - Enforced in: `RfidReaderDelete` use case
- **R-6** – The name of an RFID reader is unique among all readers, ignoring case; readers without a name are not
  compared
  - Enforced in: `RfidReaderService.updateRfidReader()` (`RfidReaderNameAlreadyUsedException`, `409`); portal: error on
    the field in "Lesegerät bearbeiten"
  - Why: only the service checks, there is no unique index (unlike `tool_name_unique`, T-2) – two people saving the
    same name at the same moment would both get through; accepted, because no device sets a name and a deploy must not
    depend on duplicates nobody checked on the server (decided 2026-11-24)
- **R-7** – `macAddress` has the format `34:CD:B0:D3:A9:30` (six hex pairs, colons); lower case is stored upper case
  - Enforced in: `MacAddress` value object (`400`)
- **R-8** – A switch box starts only with a tool assigned to it; holding a tag to it without a tool is refused
  - Enforced in: `DeviceController` – `/device/init` answers `STATE: ERROR` "Kein Werkzeug", `/device/card` "Kein
    Werkzeug"
  - Why: the controller decides for now (ADR 0005, decided 2026-11-22); decide again when the device interfaces are
    rebuilt – proposal: `ToolUsageToggle(customerId, switchBoxId)` with `NoToolAssignedToSwitchBoxException`
- **R-9** – An unknown reader registers itself at its first start – without a type, so it does not start until it gets
  one in the portal
  - Enforced in: `DeviceController` – `/device/init` creates it via `RfidReaderCreate` and answers `STATE: ERROR`
    "Lesegerät ohne Typ"

## Open Rules

Rules the portal already follows or the UI redesign plans, but the backend does not enforce yet. When one is
implemented, move it to "Business Rules / Invariants".

### Enforced only in the portal

- **R-4** – A socket name contains only lowercase letters, digits and hyphens (`^[a-z0-9-]+$`)
  - Status: Portal: checked only when the socket name changes – existing names like "Socket 43" stay valid. Backend
    accepts anything

### Planned (not implemented yet)

None.

## Domain Events

| Event | Payload |
| --- | --- |
| `RFID_READER_CREATED` | id, macAddress |
| `RFID_READER_UPDATED` | id, type, name, socketName |
| `RFID_READER_TYPE_CHANGED` | id, type |
| `RFID_READER_DELETED` | id |
