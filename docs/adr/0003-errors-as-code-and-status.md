# 0003 – Fehler als Code und Status

- **Status:** angenommen
- **Datum:** 13.11.2026

## Kontext

Das Portal ist zweisprachig (Deutsch, Englisch) und soll bei einer abgelehnten Aktion erklären, was sie sperrt und was
zu tun ist. Ein Text aus dem Backend wäre nur in einer Sprache und ließe sich nicht von einem anderen Fehler
unterscheiden.

## Entscheidung

- **Das Backend schickt einen stabilen `code`**, das Portal übersetzt ihn (`shared.errors.<CODE>`). Die Texte bleiben
  dort, wo die Sprachen sind; `detail` ist englisch und nur für das Log.
- **Drei Arten von Fehlern:** gibt es nicht → `404`, Regel verletzt → `409`, Eingabe ungültig → `400`. Was nicht sein
  kann, ist eine `IllegalStateException` (`500`), keine eigene Klasse.
- Die Antwort ist ein Problem Detail (RFC 9457) mit `code`.

## Folgen

- Jede Regel hat eine eigene Exception mit `CODE`, und jeder neue Code braucht im selben Change seine Übersetzung im
  Portal – sonst zeigt das Portal die allgemeine Meldung.
- Ein Code wird wie ein Teil der API behandelt: umbenennen nur zusammen mit dem Portal (Skill `business-rule`).
- Die Geräte bekommen ihre Texte weiter vom Backend (ADR 0005, `DeviceMessages`).
- Wie Exceptions und Antworten gebaut werden: Skills `aggregate` und `rest-api`.
