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
  would be "Nicht zugeordnet", and the tab only sets the old fields of the tool. "Aktueller Zustand" and "Verbindung
  testen" come with #50, the ⋯ menu, "Relais ausschalten …" and the danger zone with #51.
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

- **Commands only "Ein" and "Aus"** (2026-12-25, issue #49) – no line "Zustand" (`…/relay/0`,
  `…/rpc/Switch.GetStatus?id=0`) under the commands: #50 decides how the state is read, a URL shown before nothing uses
  it could drift from it.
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
