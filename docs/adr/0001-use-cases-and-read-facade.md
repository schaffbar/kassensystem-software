# 0001 – Änderungen über Use Cases, Abfragen über die Read Facade

- **Status:** angenommen
- **Datum:** 13.11.2026, ergänzt 15.11.2026

## Kontext

Eine Regel, die ein zweites Aggregat braucht („ein Lesegerät mit Werkzeug kann nicht gelöscht werden“), braucht einen
Ort zwischen Controller und Service. Ruft ein Controller mal einen Service, mal einen Use Case auf, muss für jede neue
Regel erst der Controller umgebaut werden – und Agenten kopieren, was sie im Code vorfinden, auch zwei Muster für
dasselbe.

## Entscheidung

- **Jede Änderung geht über einen Use Case** (`use_case/`), auch eine reine Weiterleitung an einen Service.
- **Jede Abfrage eines Controllers geht über seine Read Facade** (`read_facade/`, nach dem Controller benannt) – eine
  pro Controller.
- Ein Controller kennt keine Services und keine Repositories.

## Folgen

- Eine Regel mit einem zweiten Aggregat kommt in den Use Case, der schon da ist – kein Umbau des Controllers.
- Jeder Controller sieht gleich aus; das Muster ist für Mensch und Agent eindeutig.
- Mehr Klassen: ein Use Case, der nur weiterleitet, hat einen Pfad und keinen eigenen Test.
- Die Regeln im Einzelnen: Skills `use-case` und `rest-api`.
