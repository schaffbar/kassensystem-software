# 0008 – Skills sind das Wissen – erst vereinheitlichen

- **Status:** angenommen
- **Datum:** 13.11.2026

## Kontext

Agenten schreiben Code nach dem, was sie im Projekt vorfinden: eine Regel im Text, ein Beispiel im Code. Findet ein
Agent zwei Muster für dasselbe, wählt er eines – oder ein drittes. Prüfungen (ArchUnit, ESLint) fangen nur einen Teil
der Regeln ab.

## Entscheidung

- **Die Skills sind die Dokumentation des Teams:** jede Regel, wie etwas hier gebaut wird, steht in einem Skill – mit
  Grund und Beispiel; ArchUnit und ESLint setzen nur einen Teil davon durch.
- **Erst vereinheitlichen, dann Skills:** bevor ein Skill geschrieben wird, wird der Code auf ein Muster gebracht – das
  Backend wurde vereinheitlicht, bevor seine Skills entstanden.

## Folgen

- Ein Skill verweist auf echten Code als Vorbild; der Code widerspricht ihm nicht.
- Eine neue Regel kommt in den Skill im selben Change wie der Code; eine Aufgabe darf einen Skill ändern, wenn die
  Spec es im Umfang nennt.
- Agenten und Menschen lesen dieselben Regeln; eine Lücke im Skill zeigt sich als Befund im Review.
