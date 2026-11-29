# Datenbankübersicht

Das Backend speichert seine Daten in PostgreSQL im Schema `schaffbar`. Diese Übersicht beschreibt den Stand der
Migrationen bis einschließlich V10; sie ist kein vollständiges Spaltenverzeichnis.

Für den tatsächlichen Stand einer Installation und die Spalten, Datentypen, Indizes und Constraints ist die
Datenbank selbst maßgeblich. Die [Flyway-Migrationen](../src/main/resources/db/migration/) beschreiben, wie das
Schema entsteht und verändert wird; für den aktuellen Stand müssen sie zusammen betrachtet werden. Die Attribute
und fachlichen Regeln stehen in den jeweiligen Aggregate-READMEs.

## Tabellen

Alle folgenden Tabellen liegen im Schema `schaffbar`.

| Tabelle | Zweck | Fachliche Details |
| --- | --- | --- |
| `customer` | Personen mit Kontakt- und Adressdaten | [Customer](../src/main/java/de/schaffbar/core_pos/domain/customer/README.md) |
| `rfid_reader` | RFID-Lesegeräte an Theke, Türen und Werkzeugen | [RfidReader](../src/main/java/de/schaffbar/core_pos/domain/rfid_reader/README.md) |
| `rfid_tag` | Registrierte RFID-Tags | [RfidTag](../src/main/java/de/schaffbar/core_pos/domain/rfid_tag/README.md) |
| `rfid_tag_assignment` | Wartende oder aktuelle Tag-Zuweisung einer Person | [RfidTagAssignment](../src/main/java/de/schaffbar/core_pos/domain/rfid_tag_assignment/README.md) |
| `rfid_tag_assignment_history` | Historie beendeter Tag-Zuweisungen | [RfidTagAssignment](../src/main/java/de/schaffbar/core_pos/domain/rfid_tag_assignment/README.md) |
| `tool` | Werkzeuge mit Bereich, Einweisungsanforderung und optionaler Gerätezuordnung | [Tool](../src/main/java/de/schaffbar/core_pos/domain/tool/README.md) |
| `tool_instructor` | Zuordnung von Einweisern zu Werkzeugen | [Tool](../src/main/java/de/schaffbar/core_pos/domain/tool/README.md) |
| `tool_certification` | Einweisung einer Person für ein Werkzeug und ihr Status | [ToolCertification](../src/main/java/de/schaffbar/core_pos/domain/tool_certification/README.md) |
| `workshop_session` | Sitzung einer Person, die am Ende abgerechnet wird | [WorkshopSession](../src/main/java/de/schaffbar/core_pos/domain/workshop_session/README.md) |
| `workshop_usage` | Ein Werkstattbesuch vom Ein- bis zum Auschecken | [WorkshopUsage](../src/main/java/de/schaffbar/core_pos/domain/workshop_usage/README.md) |
| `tool_usage` | Nutzung eines Werkzeugs innerhalb einer Sitzung | [ToolUsage](../src/main/java/de/schaffbar/core_pos/domain/tool_usage/README.md) |
| `outbox_event` | Ereignisse als Änderungsprotokoll | [Domänenereignisse](ddd-uebersicht.md#7-domänenereignisse-domain-events) |
| `flyway_schema_history` | Von Flyway verwaltete Historie der Datenbankmigrationen | [Flyway-Konfiguration](../src/main/resources/application.yaml) |

Die Bereiche wie `HOLZ` und `FABLAB` sind keine eigene Tabelle: `tool.area` speichert den Bereich als Text; die
zulässigen Werte sind im Backend als [ToolArea](../src/main/java/de/schaffbar/core_pos/domain/tool/ToolArea.java)
festgelegt.

## Fachliche Beziehungen

Die Pfeile zeigen ID-Verweise, **keine Datenbank-Fremdschlüssel** und keine vollständigen Kardinalitäten:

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

`tool_instructor.instructor_id` verweist auf eine Person. Bei `tool_certification` verweisen sowohl `customer_id`
als auch das optionale `certified_by` auf Personen. `rfid_tag_assignment.rfid_tag_id` und `tool.rfid_reader_id` sind
optional. Die Outbox ordnet ein Ereignis über Aggregattyp und -ID zu; sie hat keinen Fremdschlüssel auf eine
bestimmte Tabelle.

Die Anwendung prüft und verarbeitet Beziehungen über Aggregatgrenzen hinweg; die Datenbank erzwingt sie nicht durch
Fremdschlüssel. Historische Verweise können absichtlich auf inzwischen gelöschte Datensätze zeigen, etwa bei bezahlten
Sitzungen, Nutzungen und der Tag-Historie nach dem Löschen einer Person oder bei `certified_by`. Ein automatisch aus
Fremdschlüsseln erzeugtes Datenbankdiagramm zeigt diese fachlichen Beziehungen daher nicht vollständig.

Einige Regeln sind zusätzlich in der Datenbank abgesichert: etwa die Eindeutigkeit von Einweisungen je Person und
Werkzeug sowie partielle eindeutige Indizes für offene Sitzungen und laufende Nutzungen. Weitere Regeln stehen in den
Aggregate-READMEs und der Anwendung.

## Ansehen und ändern

Mit einem PostgreSQL-Client wie pgAdmin oder DBeaver kann man das Schema `schaffbar` und seine Tabellen ansehen.
Die lokalen Verbindungsdaten stehen in der [Setup-Anleitung](../../../README.md#local-quick-start).
Personen- und Nutzungsdaten sind vertraulich und sollten nur mit entsprechender Berechtigung eingesehen werden.

Daten über Portal oder Backend-API ändern, nicht direkt per SQL: Dort werden Geschäftsregeln geprüft und Ereignisse
zusammen mit der Änderung in die Outbox geschrieben. Schemaänderungen erfolgen durch eine **neue** Flyway-Migration;
bereits angewendete Migrationen werden nicht nachträglich bearbeitet. Das Backend validiert beim Start, ob die
Entities zum Schema passen.
