# Aufgaben

Was offen ist, in der Reihenfolge, in der es angegangen wird. Eine erledigte Aufgabe wird hier gelöscht: die
Geschichte steht in git, was als Regel bleibt, in den Skills und den `README.md` der Aggregate, eine Entscheidung, die
dabei fällt, dort, wo `AGENTS.md` („Decisions“) sie hinlegt – mit Tragweite als ADR in [`adr/`](adr/README.md). Lose
Ideen des Maintainers: [`TODO.md`](../TODO.md).

Eine Aufgabe durch die Agenten-Pipeline: in einer neuen Session im Repo-Root „Aufgabe … durch die Pipeline“ – die
Hauptsitzung folgt dem Skill `pipeline`.
Wie gearbeitet wird (nie committen, Prüfungen, Browser ohne Schreibzugriffe): die `AGENTS.md` im Repo-Root, in
`schaffbar-backend/` und in `schaffbar-portal/`.

## Reihenfolge

1. [Nach dem nächsten Deploy prüfen](#nach-dem-nächsten-deploy-prüfen) – sobald Backend und Portal auf dem Server
   laufen.
2. [Englische Bezeichner im Code](#englische-bezeichner-im-code) – über die Pipeline.
3. [Agenten-Pipeline](#agenten-pipeline): Branch, Rechte, CI, GitHub.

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

## Englische Bezeichner im Code

Code und Bezeichner sind englisch (`AGENTS.md`, „Languages“) – die Bereiche der Werkzeuge sind es nicht. Sie sind Teil
der API, der Datenbank und der Events: Die Umbenennung ändert den Vertrag mit dem Portal und gehört durch die Pipeline
(Backend und Portal), nicht nebenbei. Es bleiben die deutschen UI-Texte („Holz“). `WlanRelais…` wird mit dem neuen
Feature umbenannt (#28). Es gibt noch keine Produktion: Alte Events und Daten dürfen per Migration umgeschrieben
werden.

- [ ] **Bereiche** `HOLZ`, `METALL`, `KREATIV` (`FABLAB` passt schon; etwa 20 Dateien): `ToolArea`, die Werte der
  Spalte `tool.area` (Migration), `POST` / `PUT /tools`, Bruno, im Portal `shared/models/tool-area.ts`, die
  Schlüssel `shared.toolAreas.*` und Testdaten.
- [ ] Auch im Glossar von `AGENTS.md`.

Vorher klären:

- [ ] Die neuen Namen: `WOOD`, `METAL`, `CREATIVE`, `FABLAB`?

## Agenten-Pipeline

Ziel: Für ein Issue, das ein Maintainer annimmt (z. B. per Label), läuft der Weg von der Anforderung bis zum Pull
Request mit Agenten. Lokal läuft das seit den drei Piloten (24.–28.11.2026): die Rollen in `.agents/roles/`, die
Hauptsitzung führt sie nach dem Skill `pipeline`, die Übergabe steht in `docs/specs/<name>.md`; die Entscheidung dazu in
[ADR 0007](adr/0007-agent-pipeline-with-roles.md). Offen ist der Weg zur Action:

1. [ ] Git-Regel für die Pipeline: ein Agent arbeitet auf seinem eigenen Branch und öffnet einen PR, `main` bleibt bei
   den Maintainern (Ausnahme zu „nie committen“ in `AGENTS.md`, nur für die Pipeline). Dann vergleicht die Rolle
   `review` gegen `main` statt gegen einen Basis-Commit.
2. [ ] Rechte: Prüfbefehle ohne Rückfrage in `.claude/settings.json`, Push und Merge nicht.
3. [ ] CI mit Backend und Testdaten (Docker Compose mit Seed) – Verify braucht ein laufendes Backend; lokal läuft es
   gegen die echte Datenbank mit abgefangenen Schreibzugriffen, in CI geht das nicht. Dabei entscheiden, ob die Rolle
   `review` selbst `mvn -q test` und `npm run check` laufen lässt – in den Piloten nie; Empfehlung: nein, die CI prüft
   den PR.
4. [ ] GitHub: Claude Code Action, ausgelöst durch ein Label am Issue; Ergebnisse als Kommentare und PR. Offen: Die
   Rolle `spec` liest die Artboards des Prototyps mit dem Werkzeug `Artifact` – in der Action ohne claude.ai geht das
   nicht. Zu den Kosten: je Rolle 3–9 min und 120–240 k Tokens, eine Nachbesserung ein Drittel bis die Hälfte davon;
   eine Aufgabe mit allen Rollen etwa 0,9 M Tokens, nur Backend etwa 0,7 M (Piloten 2 und 3).

Noch offen aus den Piloten:

- [ ] Rolle `verify`: den Dev-Server, den sie gestartet hat, am Ende beenden? Nach Pilot 2 lief er auf Port 4200
  weiter.
- [ ] Last unter WSL: Unter hoher Last (≈ 39 bei 4 Kernen) brach `npm run check` mit Zeitüberschreitungen in fremden
  Specs ab, und WSL stürzte einmal während der Rolle Portal ab – beobachten.

## Fachlich zu klären

Fragen an die Werkstatt, nicht an den Code – vor den Funktionen, die davon abhängen:

- [ ] Altersgruppen: unter 16 / unter 18 / Erwachsen mit Stichtag heute – richtig?
