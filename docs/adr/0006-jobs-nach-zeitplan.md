# 0006 – Jobs für Änderungen nach Zeitplan

- **Status:** angenommen
- **Datum:** 28.11.2026

## Kontext

Eine wartende Tag-Anfrage, die niemand abschließt, blockiert alle anderen (TA-3). Sie soll nach einer Frist von selbst
abbrechen (TA-13) – die erste Änderung im Backend, die kein Mensch und kein Gerät auslöst. Bis dahin gab es weder
`@Scheduled` noch einen Ort dafür.

## Entscheidung

- **Eine Änderung nach Zeitplan startet ein Job** im Paket `job/`: `@Component` mit einer `@Scheduled`-Methode,
  `@EnableScheduling` in `SchedulingConfiguration`.
- **Ein Job ist ein Einstieg wie ein Controller:** er ruft nur Use Cases (ArchUnit `jobsKnowOnlyUseCases`), die Logik
  und das Event liegen dort (ADR 0001, 0002).
- **Der Job rechnet den Stichtag einmal aus `Instant.now()` aus** und gibt ihn dem Use Case – getestet wird mit einem
  festen Stichtag, nicht mit der Uhr.
- **Kein ShedLock:** es läuft ein Backend-Container; mit einem zweiten müsste der Lauf gesperrt werden.
- Einstellungen eines Jobs (die Frist) kommen aus einem Record mit `@ConfigurationProperties` neben dem Job.

## Folgen

- Erster Job: `RfidTagAssignmentCancelExpiredJob` (TA-13).
- Tests eines Jobs brauchen weder Warten noch eine gestellte Uhr.
- Gleichzeitig mit einem Menschen oder Gerät gewinnt, wer zuerst schreibt (`@Version`); ein gescheiterter Lauf steht
  als Fehler im Log.
- Die Regeln im Einzelnen: `schaffbar-backend/AGENTS.md`, Skills `use-case` und `backend-testing`.
