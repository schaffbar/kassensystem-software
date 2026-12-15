# Important

- [Backend] Werkstatt Nutzung wird für jede andgefangene Stunde abgerechnet nicht 6 min.
- [ ] Firmware: `/device/init` antwortet einem Lesegerät ohne Typ jetzt „Lesegerät ohne Typ“ statt „Nicht Gefunden“
      (R-9). Vergleicht die Firmware den Text?
- [ ] Uhrzeit am Display (`/init`, Ein- und Austrittszeit): sie kommt jetzt aus der festen Zone `Europe/Berlin`,
      nicht mehr aus der Zeitzone des Servers.
- [ ] Fehlermeldungen gegen das echte Backend: eine Aktion, die das Backend ablehnt, zeigt im Portal den übersetzten
      Text des Codes, nicht die allgemeine Meldung „Speichern fehlgeschlagen“.

## TODO

- [Api] Tool.createdAt and updatedAt - add
- [Backend] Validate HTTP response before sending back
- [Backend] Migrate to Spring Boot 4
- [Backend] close all tool sessions when restarting server/backend
- [PostgreSql] init.sql Add NOT NULL constraints to customer

## Architecture

- [Backend] LocalDateTime instead of Instant? (WorkshopSession, WorkshopUsage, ToolUsage)
- [Backend] HTTP response - missing values as null or NON_NULL option -> adapt ApiModels in portal
- [Backend] Open Telemetry
- [PostgreSql] Add indexes

## Feature

- [RFID-Tag] deactivate
- [RFID-Tag] Show time left to assign - after schedular is implemented

- [Feature] Test connection to shelly
- [Backend] Implement new interfaces for device
- [Feature] Assignment und Unassignment von fixen RFID tags
- [Feature] Jahresabo (vom 1.1 oder vom Tag wo es gakauft wurde)

## Production

- [PROD] DSGVO Art. 17 - Outbox table and logs
- [PROD] Database backup
- [PROD] docker compose - change postgres port from "5432:5432" to "127.0.0.1:5432:5432"
