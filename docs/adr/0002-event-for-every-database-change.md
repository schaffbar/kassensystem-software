# 0002 – Jede Datenbankänderung erzeugt ein Event, die Outbox ist das Änderungsprotokoll

- **Status:** angenommen
- **Datum:** 16.11.2026, ergänzt 22.11.2026

## Kontext

Die Services schreiben zu ihren Änderungen ein Event in die Outbox-Tabelle (`OutboxEventStore`). Die Historie einer
Tag-Zuweisung (`RfidTagAssignmentHistory`) wurde ohne Event geschrieben – eine Abkürzung, keine Absicht. Einen Abnehmer
der Events gibt es nicht.

## Entscheidung

- **Jede Änderung in der Datenbank erzeugt ein Event**, auch Löschen und das Schreiben einer inneren Entity. Die
  Änderung einer inneren Entity steht im Event ihres Aggregats.
- **Die Outbox bleibt ohne Relay** (22.11.2026): vorerst liest niemand die Events; die Outbox ist das
  Änderungsprotokoll. Die Spalten `processed`, `processedAt` und `owner` bleiben als Vorbereitung für einen späteren
  Abnehmer.

## Folgen

- Jede Änderung ist im Nachhinein nachvollziehbar – wer, was, wann – auch ein automatischer Abbruch durch einen Job.
- Eine Änderung ohne Event ist ein Fehler, keine Ermessensfrage; neue Use Cases und Jobs müssen ein Event erzeugen.
- Ein späterer Abnehmer (Relay) kann ohne Änderung an den Services dazukommen.
- Wie Events und Payloads gebaut werden: Skill `aggregate`.
