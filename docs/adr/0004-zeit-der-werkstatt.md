# 0004 – Zeit der Werkstatt in `Europe/Berlin`

- **Status:** angenommen
- **Datum:** 23.11.2026

## Kontext

„Heute“ (für die Altersgruppe und die Prüfung des Geburtsdatums) und die Uhrzeit am Display der Geräte kamen aus der
Zeitzone der JVM – also aus dem Server, dem Docker-Image oder einer Variablen `TZ`. Das Ergebnis hing davon ab, wo das
Backend läuft.

## Entscheidung

- **Gespeichert wird `Instant`.**
- **„Heute“ und die Uhrzeit am Gerät kommen aus der festen Zone `Europe/Berlin`** (`shared/time/WorkshopTime`), nie
  aus der Zeitzone der JVM.

## Folgen

- Das Verhalten hängt nicht vom Server ab; `TZ` in Image oder Compose ist nicht nötig.
- Jede Stelle, die einen Tag oder eine Uhrzeit der Werkstatt braucht, nimmt `WorkshopTime` – nie `LocalDate.now()`
  oder `ZoneId.systemDefault()`.
- Eine zweite Werkstatt in einer anderen Zone würde die Zone zu einer Einstellung machen.
