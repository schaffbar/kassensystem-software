# Important

- [ ] Firmware: `/device/init` antwortet einem Lesegerät ohne Typ jetzt „Lesegerät ohne Typ“ statt „Nicht Gefunden“
      (R-9). Vergleicht die Firmware den Text?
- [ ] Uhrzeit am Display (`/init`, Ein- und Austrittszeit): sie kommt jetzt aus der festen Zone `Europe/Berlin`,
      nicht mehr aus der Zeitzone des Servers.
- [ ] Fehlermeldungen gegen das echte Backend: eine Aktion, die das Backend ablehnt, zeigt im Portal den übersetzten
      Text des Codes, nicht die allgemeine Meldung „Speichern fehlgeschlagen“.

- start und stop nicht über Instant.now() in Entity
- alle Löschdialoge angleichen
