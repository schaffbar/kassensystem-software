# Database Overview

The backend stores its data in PostgreSQL in the `schaffbar` schema. This overview describes the state of the
migrations through V10; it is not a complete column directory.

For the actual state of an installation and its columns, data types, indexes, and constraints, the database itself
is authoritative. The [Flyway migrations](../src/main/resources/db/migration/) describe how the schema is created
and changed; they must be considered together for the current state. The attributes and business rules are documented
in the respective aggregate READMEs.

## Tables

All of the following tables are located in the `schaffbar` schema.

| Table | Purpose | Business Details |
| --- | --- | --- |
| `customer` | People with contact and address information | [Customer](../src/main/java/de/schaffbar/core_pos/domain/customer/README.md) |
| `rfid_reader` | RFID readers at counters, doors, and tools | [RfidReader](../src/main/java/de/schaffbar/core_pos/domain/rfid_reader/README.md) |
| `rfid_tag` | Registered RFID tags | [RfidTag](../src/main/java/de/schaffbar/core_pos/domain/rfid_tag/README.md) |
| `rfid_tag_assignment` | Pending or current tag assignment for a person | [RfidTagAssignment](../src/main/java/de/schaffbar/core_pos/domain/rfid_tag_assignment/README.md) |
| `rfid_tag_assignment_history` | History of completed tag assignments | [RfidTagAssignment](../src/main/java/de/schaffbar/core_pos/domain/rfid_tag_assignment/README.md) |
| `tool` | Tools with an area, certification requirement, and optional device assignment | [Tool](../src/main/java/de/schaffbar/core_pos/domain/tool/README.md) |
| `tool_instructor` | Assignment of instructors to tools | [Tool](../src/main/java/de/schaffbar/core_pos/domain/tool/README.md) |
| `tool_certification` | A person's certification for a tool and its status | [ToolCertification](../src/main/java/de/schaffbar/core_pos/domain/tool_certification/README.md) |
| `workshop_session` | A person's session, which is invoiced at the end | [WorkshopSession](../src/main/java/de/schaffbar/core_pos/domain/workshop_session/README.md) |
| `workshop_usage` | A workshop visit from check-in to check-out | [WorkshopUsage](../src/main/java/de/schaffbar/core_pos/domain/workshop_usage/README.md) |
| `tool_usage` | Use of a tool within a session | [ToolUsage](../src/main/java/de/schaffbar/core_pos/domain/tool_usage/README.md) |
| `outbox_event` | Events stored as an audit log | [Domain Events](ddd-overview.md#7-domain-events) |
| `flyway_schema_history` | Database migration history managed by Flyway | [Flyway Configuration](../src/main/resources/application.yaml) |

Areas such as `HOLZ` and `FABLAB` do not have their own table: `tool.area` stores the area as text; the permitted values
are defined in the backend by [ToolArea](../src/main/java/de/schaffbar/core_pos/domain/tool/ToolArea.java).

## Business Relationships

The arrows show ID references, **not database foreign keys**, and not complete cardinalities:

```mermaid
flowchart LR
    rfid_tag_assignment --> customer
    rfid_tag_assignment --> rfid_tag
    rfid_tag_assignment_history --> customer
    rfid_tag_assignment_history --> rfid_tag
    tool --> rfid_reader
    tool_instructor --> tool
    tool_instructor --> customer
    tool_certification --> tool
    tool_certification --> customer
    workshop_session --> customer
    workshop_usage --> customer
    workshop_usage --> workshop_session
    tool_usage --> customer
    tool_usage --> tool
    tool_usage --> workshop_session
```

`tool_instructor.instructor_id` references a person. In `tool_certification`, both `customer_id` and the optional
`certified_by` reference people. `rfid_tag_assignment.rfid_tag_id` and `tool.rfid_reader_id` are optional. The outbox
associates an event with an aggregate type and ID; it has no foreign key to a specific table.

The application validates and processes relationships across aggregate boundaries; the database does not enforce
them through foreign keys. Historical references may intentionally point to records that have since been deleted,
for example in paid sessions, usages, and tag history after a person is deleted, or in `certified_by`. An automatically
generated database diagram based on foreign keys therefore does not show all of these business relationships.

Some rules are also enforced in the database, such as the uniqueness of certifications per person and tool and partial
unique indexes for open sessions and active usages. Additional rules are defined in the aggregate READMEs and in the
application.

## Viewing and Changing Data

Using a PostgreSQL client such as pgAdmin or DBeaver, you can view the `schaffbar` schema and its tables. The local
connection details are provided in the [Setup Guide](../../../README.md#local-quick-start). Person and usage data is
confidential and should only be viewed by authorized personnel.

Change data through the portal or backend API, not directly via SQL: this validates business rules and writes events
to the outbox together with the change. Perform schema changes through a **new** Flyway migration; migrations that
have already been applied must not be modified afterward. At startup, the backend validates that the entities match
the schema.
