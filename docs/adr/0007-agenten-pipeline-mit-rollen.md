# 0007 – Agenten-Pipeline mit Rollen

- **Status:** angenommen
- **Datum:** 23.11.2026, ergänzt 24.11.2026 und nach den Piloten 28.11.2026

## Kontext

Aufgaben sollen von der Anforderung bis zum Pull Request mit Agenten laufen. Zur Wahl standen ein Agent pro Thema (etwa
ein Regel-Agent) oder wenige Rollen entlang des Weges. Jede Übergabe zwischen Agenten verliert Wissen, und die
wertvollsten Momente im Redesign waren Entscheidungen (Banner trotz WS-5, Leihtag-Filter, Löschkonzept) – die darf kein
Agent allein treffen.

## Entscheidung

- **Rollen statt eines Agenten pro Thema:** `spec`, `implement-backend`, `implement-portal`, `verify`, `review`
  (`.agents/roles/`, mit Adaptern in `.claude/agents/`). Das Wissen steckt in den Skills, mehrere Rollen nutzen dieselben (ADR 0008); eine
  Geschäftsregel setzen sie mit dem Skill `business-rule` um.
- **Backend und Portal getrennt:** je eine Rolle mit eigenen Skills, Prüfungen und Ordnern und kleinerem Kontext –
  dafür eine Übergabe mehr. Das Portal baut nach dem Backend, gegen den Vertrag der Spec und den Bericht des Backends.
- **Übergabe in einer Datei pro Aufgabe:** `docs/specs/<kurzname>.md` nach `docs/specs/vorlage.md`, jede Rolle schreibt
  ihren Abschnitt; was eine Rolle wissen muss, steht dort und nicht im Chat. Nach dem Merge gelöscht.
- **Entscheidungen trifft Piotr:** eine Rolle stellt offene Punkte als Frage und hält an, statt zu raten; nur Piotr
  gibt eine Spec frei.
- **Die Hauptsitzung führt:** ein Sub-Agent kann keinen Sub-Agenten starten – die Hauptsitzung ruft die Rollen
  nacheinander auf, legt Piotr die Fragen vor und schreibt nur, was keiner Rolle gehört (Skill `pipeline`). Einen
  Befund behebt die Rolle, die den Code geschrieben hat.

## Folgen

- Drei Piloten (24.–28.11.2026: eine Regel, eine Funktion, nur Backend) liefen durch; die Übergabe über die Datei trug,
  wo alles in der Datei stand – ein Hinweis nur im Chat ging verloren.
- Je Rolle 3–9 min und 120–240 k Tokens; eine Aufgabe mit allen Rollen etwa 0,9 M Tokens.
- Die Regeln der Hauptsitzung stehen im Skill `pipeline`, die der Rollen in ihren Definitionen; offen ist der Weg zur
  GitHub Action (`docs/aufgaben.md`, „Agenten-Pipeline“).
