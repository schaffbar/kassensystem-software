# WLAN relays (`wifi-relays/`)

The list of WLAN relays, the detail page of a relay and the dialogs "WLAN-Relais hinzufügen" and "WLAN-Relais
bearbeiten".

What the user sees in this feature and was decided. A decision that changes the design is carried into the prototype
too (`docs/prototype/`, skill `prototype-sync`); where the two disagree, this file wins and the artboard is out of
date. How it is built is in the skills (`.agents/skills/portal-…`); a rule of the backend is in the `README.md` of
its aggregate (`domain/wifi_relay/README.md`).

A new decision comes with its date under its page; a changed one replaces the old (both dates), a revoked one is
deleted.

## The whole feature

- **First step of #28 without a tool** (2026-12-25, issue #49) – the artboards `WifiRelays`, `WifiRelayDetail` and
  `WifiRelayEditDialog` stay the target design of #28 and are not changed. Until a relay belongs to a tool (#28 step
  4), everything that names a tool or the assignment in the tab "Hardware" is left out: the column and the card
  "Werkzeug", the filter chips "Alle / Zugeordnet / Nicht zugeordnet", the info banner about free relays, the badge
  "Nicht zugeordnet", "Zugeordnet zu …" in the dialog and the hints that send staff to the tab "Hardware" – every relay
  would be "Nicht zugeordnet", and the tab only sets the old fields of the tool. The ⋯ menu, "Relais ausschalten …" and
  the danger zone come with #51. "Aktueller Zustand" and "Verbindung testen" are there since #50 (2026-12-25, issue
  #50, replaces the sentence of 2026-12-25, issue #49), without what names a tool or the assignment (below, "Relay
  detail").
- **IP address as the relay's name** (2026-12-25, issue #49) – a relay has no name: lists, title, breadcrumb and the
  messages ("WLAN-Relais 192.168.10.42 gespeichert" – the new address after an edit) name it by its IP address.

## Relay list

- **Texts without the assignment** (2026-12-25, issue #49) – subtitle „{{count}} Relais“ without „· N zugeordnet ·
  Zugeordnet wird beim Werkzeug im Tab „Hardware““; search placeholder „IP-Adresse oder Socket-Name“; no-hit message
  „Suchbegriff anpassen.“; empty list „Ein WLAN-Relais schaltet den Strom eines Werkzeugs.“ without „Erst hier anlegen,
  dann beim Werkzeug im Tab „Hardware“ zuordnen.“
- **Sorted by IP address** (2026-12-25, issue #49) – numerically per octet (`192.168.10.9` before `192.168.10.31`);
  the artboard sorts by tool, which a relay does not have yet.
- **The IP address is the link** (2026-12-25) – the whole row opens the detail page, the IP address cell is a link, so
  a row is reachable by keyboard while there is no ⋯ menu.

## Relay detail

- **Commands with the line „Zustand“** (2026-12-25, issue #50; replaces "Commands only „Ein“ and „Aus“" of 2026-12-25,
  issue #49) – the card „Einstellungen“ shows a third line „Zustand:“ with the URL the backend asks
  (`http://<IP>/relay/0` for Shelly 1, `http://<IP>/rpc/Switch.GetStatus?id=0` for Shelly 1 Gen3); the dialogs keep
  „Ein“ / „Aus“ only.
- **One column: test banner, „Aktueller Zustand“, „Einstellungen“** (2026-12-25, issue #50) – header actions
  „Bearbeiten“, „Verbindung testen“, then the reload icon; the banner of the test inside the column, as wide as the
  cards. Left out until #28 step 6 / #51: the tile „Werkzeug“ and the comparison line below the tiles, „Relais
  ausschalten …“, and the effect line of the offline banner („Das Relais ist keinem Werkzeug zugeordnet – es fällt
  nichts aus.“) – it names the assignment, and in phase 1 a tool may still switch the same relay over its old fields.
- **When the state is asked** (2026-12-25, issue #50) – live when the page opens, together with the relay (the page
  shows the relay without waiting), again on „Neu abfragen“, the reload icon and after a saved edit; never on a timer.
  The page's progress bar and red line stay for the relay; a failed state request shows the red line in the card
  instead of the tile, „Neu abfragen“ stays.
- **Time line „Live abgefragt um …“ and the first query** (2026-12-25, issue #50, question 4) – instead of the
  artboard's „Live abgefragt beim Öffnen, 15:40“: the time of whatever asked last (opening, „Neu abfragen“, reload,
  edit, a test). During the first query the tile says „Wird abgefragt …“ with a spinner and the time line waits; during
  a later query the tile keeps the last state and only the button says „Wird abgefragt …“.
- **After a saved edit the card asks as on opening** (2026-12-26, issue #50) – the tile shows „Wird abgefragt …“ with a
  spinner, no sub line, and the time line waits for the answer, instead of keeping the state of the old address or type
  during the new query.
- **The tile follows every test** (2026-12-25, issue #50, question 3) – unlike the artboard (only an offline result
  changes it), the tile takes the state of every test answer, so tile and banner never contradict each other; a later
  „Neu abfragen“ or reload changes the tile and leaves the banner, which keeps its own time. The tile shows the answer
  the backend asked for last (`currentWifiRelayState`) – also a test answer after a failed state request.
- **The hint below „Antwortet nicht“** (2026-12-25, issue #50; hidden during a test since 2026-12-26) – „Ob das Relais
  ein- oder ausgeschaltet ist, …“ shows below the tile while it says „Antwortet nicht“, but not while the offline
  banner explains it, and not while a test runs – the card would grow and shrink again with the next result.
- **An answer that is not a state is „Antwortet nicht“** (2026-12-25, issue #50, question 2) – a relay with a password,
  another device or a wrong type shows the same tile and banner as a relay that does not answer (WR-6).
- **The test result stays until the next test, a saved edit or leaving the page** (2026-12-25, issue #50) – after an
  edit the result is removed, it belongs to the old address or type; no success snackbar, a failed request shows only
  the snackbar of the error interceptor.
- **Unknown relay** (2026-12-25, issue #49) – a `404` shows the card „WLAN-Relais nicht gefunden“ with „Zu den
  WLAN-Relais“ and only the breadcrumb in the header; other load errors and loading keep the progress bar and the red
  line until #3.

## Dialogs "WLAN-Relais hinzufügen" / "WLAN-Relais bearbeiten"

- **Preset type Shelly 1 Gen3** (2026-12-25, issue #49) – the workshop runs Shelly 1 Gen3 relays.
- **No closing line** (2026-12-25, issue #49) – „Danach beim Werkzeug im Tab „Hardware“ zuordnen.“ is left out, there
  is nothing to assign yet.
- **IP address as the backend accepts it** (2026-12-25, issue #49) – four decimal octets 0–255, no leading zero,
  nothing around it (`IpAddress`, WR-2); stricter than the field of the tool's tab "Hardware", which accepts leading
  zeros the backend rejects.
- **"IP address taken" at the field** (2026-12-25, issue #49) – compared with the loaded relay list (WR-3, the edited
  relay keeps its own address), shown once the field is left or on saving – as the name check of the RFID readers
  (R-6), not while typing as the artboard's state `ipTaken` suggests.
