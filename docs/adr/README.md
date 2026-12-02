# Architekturentscheidungen (ADR)

Entscheidungen mit Tragweite – solche, die mehrere Teile prägen, eine Alternative ausschließen und teuer zurückzudrehen
sind. Jede in einer eigenen Datei, kurz nach Michael Nygard: Status, Kontext, Entscheidung, Folgen.

Was nicht hierher gehört:

- eine Konvention (Namen, Pfade, Testmuster) – sie steht als Regel im Skill, ihr Grund dort in einem Satz;
- eine fachliche Entscheidung des Backends – sie steht als „Why“ unter ihrer Regel in der `README.md` des Aggregats;
- ein Verhalten des Portals – es steht in der `README.md` des Features (`schaffbar-portal/src/app/<feature>/`).

Pflege: eine neue ADR bekommt die nächste Nummer (`NNNN-title-in-kebab-case.md`, Dateiname englisch) und eine Zeile
unten. Eine ADR wird nicht umgeschrieben, wenn sich die Entscheidung ändert: die neue ADR ersetzt sie, die alte bekommt
den Status „ersetzt durch NNNN“. Eine Ergänzung, die die Entscheidung nicht ändert, kommt mit Datum dazu.

| Nr. | Entscheidung | Status |
| --- | --- | --- |
| [0001](0001-use-cases-and-read-facade.md) | Änderungen über Use Cases, Abfragen über die Read Facade | angenommen |
| [0002](0002-event-for-every-database-change.md) | Jede Datenbankänderung erzeugt ein Event, die Outbox ist das Änderungsprotokoll | angenommen |
| [0003](0003-errors-as-code-and-status.md) | Fehler als Code und Status | angenommen |
| [0004](0004-workshop-time.md) | Zeit der Werkstatt in `Europe/Berlin` | angenommen |
| [0005](0005-firmware-contract.md) | Der Vertrag mit der Firmware bleibt | angenommen |
| [0006](0006-scheduled-jobs.md) | Jobs für Änderungen nach Zeitplan | angenommen |
| [0007](0007-agent-pipeline-with-roles.md) | Agenten-Pipeline mit Rollen | angenommen |
| [0008](0008-skills-are-the-knowledge.md) | Skills sind das Wissen – erst vereinheitlichen | angenommen |
