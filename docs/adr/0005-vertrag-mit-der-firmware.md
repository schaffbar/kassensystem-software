# 0005 – Der Vertrag mit der Firmware bleibt

- **Status:** angenommen
- **Datum:** 13.11.2026

## Kontext

Die RFID-Lesegeräte (Türwächter, Schaltbox, Theke) sprechen mit dem Backend über eigene Endpunkte (`/device/…`). Ihre
Firmware ist ausgeliefert und lässt sich nicht im selben Schritt wie das Backend ändern. Die Geräte-API folgt deshalb
nicht den Regeln der übrigen API (ADR 0003).

## Entscheidung

- **Der Vertrag mit der Firmware bleibt:** Feldnamen, deutsche Texte für das Display, immer `200` – auch bei einer
  abgelehnten Aktion.
- **Die Logik liegt in Use Cases** wie bei jeder Änderung (ADR 0001); der `DeviceController` übersetzt nur.
- Wo das nicht passt, wird am einzelnen Endpunkt entschieden (Beispiel: die Schaltbox ohne Werkzeug, R-8, prüft
  vorerst der Controller).

## Folgen

- Stand der Implementierung: Der Controller beantwortet behandelte Fälle mit `200`. Spring kann Anfragen vorher
  ablehnen (etwa bei ungültigem JSON oder falschem Content-Type); diese Antworten erfüllen den `200`-Vertrag nicht.
- Eine Regel, die ein Gerät treffen kann, braucht neben ihrem Code einen Text in `DeviceMessages` und einen Gerätetest
  (Skill `rest-api`).
- Ein geänderter Text am Display kann die Firmware treffen, wenn sie den Text vergleicht – nach einem Deploy prüfen.
- Ein Umbau der Geräte-Schnittstellen ist eine eigene Aufgabe, zusammen mit der Firmware.
