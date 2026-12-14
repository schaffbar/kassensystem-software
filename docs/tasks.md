# Aufgaben

Was offen ist, in der Reihenfolge, in der es angegangen wird. Eine erledigte Aufgabe wird hier gelöscht: die
Geschichte steht in git, was als Regel bleibt, in den Skills und den `README.md` der Aggregate, eine Entscheidung, die
dabei fällt, dort, wo `AGENTS.md` („Decisions“) sie hinlegt – mit Tragweite als ADR in [`adr/`](adr/README.md). Lose
Ideen des Maintainers: [`TODO.md`](../TODO.md).

Eine Aufgabe durch die Agenten-Pipeline: in einer neuen Session im Repo-Root „Aufgabe … durch die Pipeline“ – die
Hauptsitzung folgt dem Skill `pipeline`.
Wie gearbeitet wird (nie committen, Prüfungen, Browser ohne Schreibzugriffe): die `AGENTS.md` im Repo-Root, in
`schaffbar-backend/` und in `schaffbar-portal/`.

## Nach dem nächsten Deploy prüfen

Backend und Portal werden zusammen deployt (`deployment.md`); ein Agent deployt nicht. Seit dem Backend-Review
(22.–23.11.2026) haben sich die feste Zeitzone der Werkstatt, die Antworten an die Geräte und einige Fehlercodes und
Pfade geändert. Auf dem Server prüfen:

- [ ] Firmware: `/device/init` antwortet einem Lesegerät ohne Typ jetzt „Lesegerät ohne Typ“ statt „Nicht Gefunden“
      (R-9). Vergleicht die Firmware den Text?
- [ ] Uhrzeit am Display (`/init`, Ein- und Austrittszeit): sie kommt jetzt aus der festen Zone `Europe/Berlin`,
      nicht mehr aus der Zeitzone des Servers.
- [ ] Fehlermeldungen gegen das echte Backend: eine Aktion, die das Backend ablehnt, zeigt im Portal den übersetzten
      Text des Codes, nicht die allgemeine Meldung „Speichern fehlgeschlagen“.
