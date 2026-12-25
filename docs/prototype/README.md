# Prototype of the portal

The design of the portal: one artboard per page, dialog and menu, as HTML. These files are the source of the
prototype (ADR [0010](../adr/0010-prototype-in-the-repository.md)); the Claude artifact
<https://claude.ai/artifact/MUj2FTVMMR2MEUWdbJ5vEM> shows them as a clickable canvas (Play, Tweaks) to whoever it is
shared with. Both are kept equal with the skill `prototype-sync`.

**Synced with the artifact:** version `1798153231-8522`, 25.12.2026 – the files as they were then: `sync.sha256`

## Files

- `<Name>.dc.html` – one artboard. Its title on the canvas and its place are in `canvas.json`.
- `canvas.json` – the canvas: per artboard `title` (`<Feature> – <what>`, e.g. "Werkzeuge – Dialog: Einweiser
  hinzufügen"), position `x`/`y` and size `w`/`h`. One row per feature (same `y`): the overview or list first, then its
  dialogs, then the detail page and its dialogs. `notes` holds the note at the end of each row – the main changes
  against the old portal, in German; `order` the order of the artboards.
- `sync.sha256` – the checksums of these files at the last sync with the artifact (skill `prototype-sync`).

| Feature | Artboards |
| --- | --- |
| Übersicht (dashboard) | `Main`, `Mobile` |
| Benutzer (users) | `Users`, `UserRowMenu`, `UserNewDialog`, `UserDetail`, `UserEditDialog`, `UserDeleteDialog`, `SessionCloseDialog`, `CheckInDialog`, `CheckOutDialog`, `RfidAssignDialog`, `RfidUnassignDialog`, `CertActionDialog` |
| Werkzeuge (tools) | `ToolList`, `ToolRowMenu`, `ToolNewDialog`, `ToolDetail`, `ToolEditDialog`, `ToolDeleteDialog`, `CertBatchDialog`, `InstructorAddDialog`, `InstructorRemoveDialog`, `ReaderUnlinkDialog`, `RelayRemoveDialog`, `ToolManualStartDialog`, `ToolManualStopDialog` |
| RFID-Tags | `RfidTags`, `TagRowMenu`, `TagActionDialog` |
| RFID-Lesegeräte | `RfidReaders`, `ReaderRowMenu`, `RfidReaderDetail`, `ReaderEditDialog`, `ReaderDeleteDialog` |
| WLAN-Relais (wifi relays) | `WifiRelays`, `RelayRowMenu`, `WifiRelayDetail`, `WifiRelayEditDialog`, `RelaySwitchOffDialog` (`RelayRemoveDialog` from the tools) |
| Styleguide | `Styleguide` – colors, type, components |

## Reading an artboard

The files are not rendered locally: the runtime that draws them (`support.js`, `<x-dc>`) belongs to the artifact and
is not in the repository. Read them as source:

- `<helmet>` – fonts and page styles; the content follows it.
- Inline styles with tokens and their light value as fallback: `var(--surface, #FFFFFF)`. The tokens are the ones of
  the portal (skill `portal-design`, "Tokens").
- `{{name}}` – a value from the script at the end of the file (`renderVals()` returns them; names, numbers and ids are
  example data).
- `<sc-if value="{{blocked}}">` – shown only in that state; `<sc-for list="{{rows}}">` – repeated per row.
  `hint-placeholder-val` and `hint-placeholder-count` only tell the editor which state to draw; they are not behaviour.
- `<dc-import name="ReaderEditDialog" …>` – another artboard embedded with its inputs (a dialog opened from this
  page).
- `data-props` on the script – the Tweaks of the artboard (e.g. `dark`, `tab`, `offline`, a dialog variant). A Tweak
  changed in the canvas is saved as the artboard's default.

## Changing the prototype

Deliberate deviations of the portal from the prototype are recorded in the feature's `README.md`
(`schaffbar-portal/src/app/<feature>/README.md`); the prototype follows them, the portal does not "fix" towards an
older artboard.

A change is made either in the artifact (with preview) or here (as text) – never in both at the same time – and synced
with the skill `prototype-sync`. Syncing needs the artifact's owner and Claude Code; anyone else changes the files
here and asks the owner to publish them.
