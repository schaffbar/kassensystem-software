# WifiRelay

**Aggregate Root:** `WifiRelay`

**Identity:** `WifiRelayId` (UUID)

A WLAN relay switches the power of a tool over HTTP (UI: „WLAN-Relais“). Introduced next to the old relay fields of
the tool (`Tool.wlanRelaisType`, `Tool.ipAddress`, T-4 … T-7), which still switch the tool: a relay has no tool yet –
the tool switches over to it in a later step of issue #28. Staff can ask a relay for its state, switch it off (WR-7)
and delete it – switched off first (WR-8).

## Attributes

| Field | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID` | PK |
| `type` | `WifiRelayType` | `@NotNull` enum (WR-1) |
| `ipAddress` | `String` | `@NotBlank`, `@Column(unique = true)`, read as `IpAddress` (WR-2, WR-3) |
| `socketName` | `String` | optional, free text – the label of the socket, no rule (as `RfidReader.socketName`) |
| `createdAt` | `Instant` | `@NotNull` |
| `updatedAt` | `Instant` | `@Version` |

**Enum:** `WifiRelayType` – the types of the tool's `WlanRelaisType` without `SHELLY_2` (WR-1); both stay until the tool
fields are removed (#28)

| Value | Protocol | Path | On | Off |
| --- | --- | --- | --- | --- |
| `SHELLY_1` | `http` | `/relay/0?` | `turn=on` | `turn=off` |
| `SHELLY_1_GEN3` | `http` | `/rpc/Switch.Set?` | `id=0&on=true` | `id=0&on=false` |

The relay is switched by `<protocol>://<ipAddress><path><on or off>` – `WifiRelayClient` sends the off command to switch
it off (WR-7); the on command is not sent by the backend. Its state is asked by `WifiRelayClient`, one
method per type: `SHELLY_1` – the Gen1 API, `GET http://<ipAddress>/relay/0`, the boolean field `ison` of the JSON
answer; `SHELLY_1_GEN3` – the RPC API, `GET http://<ipAddress>/rpc/Switch.GetStatus?id=0`, the boolean field `output`;
`true` → `ON`, `false` → `OFF`.

**Enum:** `WifiRelayState` – what a relay answers when it is asked for its state (WR-5, WR-6); not stored

| Value | Meaning |
| --- | --- |
| `ON` | the relay answered, its power is on |
| `OFF` | the relay answered, its power is off |
| `UNREACHABLE` | the relay gave no state – no connection within the connect timeout, no answer within the read timeout, or an answer that is no state (WR-6) |

## Commands

| Command | Fields | Use case |
| --- | --- | --- |
| `CreateWifiRelayCommand` | type (`WifiRelayType`), ipAddress (`IpAddress`), socketName | `WifiRelayCreate` |
| `UpdateWifiRelayCommand` | id (`WifiRelayId`), type (`WifiRelayType`), ipAddress (`IpAddress`), socketName | `WifiRelayUpdate` |
| _(switch off, no command)_ | id (`WifiRelayId`) | `WifiRelaySwitchOff` |
| _(delete, no command)_ | id (`WifiRelayId`), force (`boolean`) | `WifiRelayDelete` |

## Business Rules / Invariants

- **WR-1** – A WLAN relay has a type
  - Enforced in: Bean Validation `@NotNull` on `CreateWifiRelayCommand`, `UpdateWifiRelayCommand` and their request
    bodies (`400`)
  - Why: Shelly 2 removed – the workshop uses only Shelly 1 and Shelly 1 Gen3; no relay of that type exists, so no
    migration (decided 2026-12-26, issue #50)
- **WR-2** – A WLAN relay has an IP address in the form `192.168.10.42`
  - Enforced in: `IpAddress` value object, Bean Validation `@NotNull @Valid` on the commands and their request bodies
    (`400`)
- **WR-3** – The IP address of a WLAN relay is unique among all WLAN relays
  - Enforced in: `WifiRelayService.createWifiRelay()`, `WifiRelayService.updateWifiRelay()` – the relay keeps its own
    address (`WifiRelayIpAddressAlreadyUsedException`, `409`), DB unique constraint; portal: error on the field
    „IP-Adresse“ in both dialogs
  - Why: the IP address is not compared with the old relay fields of the tool (`Tool.ipAddress`, T-4) until the tool
    switches over to the WLAN relay – a relay may get an address a tool still has, and the switch-over migrates the
    tools' relays by that address (decided 2026-12-24, issue #28)
- **WR-4** – The protocol, the path and the on/off commands of a WLAN relay follow from its `WifiRelayType` – not
  stored per relay, not user-settable
  - Enforced in: `WifiRelayType`; `WifiRelayClient.switchOff()` builds the off URL from it (WR-7)
- **WR-5** – Reading the state and testing the connection only ask a WLAN relay – they never switch it and change
  nothing in the backend
  - Enforced in: `WifiRelayClient` – its two state queries, `getGen1State()` (`SHELLY_1`) and `getRpcState()`
    (`SHELLY_1_GEN3`), send only a `GET` without body to the state URL of the type, no redirect followed;
    `WifiRelayReadFacade` (`@Query`, no event, no row)
- **WR-6** – A WLAN relay that does not connect within the connect timeout or does not answer within the read timeout
  does not answer
  - Enforced in: `WifiRelayClient` – the connect timeout `application.rest.client.wifi-relay.connect-timeout`
    (`WIFI_RELAY_CONNECT_TIMEOUT`) and the read timeout `application.rest.client.wifi-relay.read-timeout`
    (`WIFI_RELAY_READ_TIMEOUT`, until the complete answer) from `WifiRelayProperties`; no connection (refused, no
    route), an HTTP error status (`401`, `404`, …), a body that is not JSON or lacks the boolean field of the type count
    the same: `UNREACHABLE`, no response time, the reason logged at `info` – answered with `200`, not as an error
    (ADR 0011)
  - Why: the connect timeout and the read timeout are properties of their own, so the workshop can change them on the
    server without a build – a Shelly in the workshop WLAN answers in milliseconds, and the detail page must not hang
    (decided 2026-12-24, issue #50; two timeouts of their own instead of one limit, decided 2026-12-26); an answer that
    is not a state counts as no answer – for staff both mean the relay cannot be switched from here (decided
    2026-12-25, issue #50)
- **WR-7** – A WLAN relay is switched off with the off command of its type and counts as switched off only when it
  confirms it
  - Enforced in: `WifiRelayClient.switchOff()` – one `GET <protocol>://<ipAddress><path><offCommand>` of its
    `WifiRelayType` without body, no redirect followed, with the timeouts of WR-6; confirmed by a `2xx` JSON answer
    with the boolean `ison` = `false` (`SHELLY_1`, Gen1 API) or with the boolean `was_on` of either value
    (`SHELLY_1_GEN3`, RPC API – it does not report the new state); everything else (no connection, a timeout, an error
    status, no JSON, the field missing, `ison` = `true`) is not switched off, the reason logged at `info`; the state is
    not asked first; `WifiRelaySwitchOff` use case (`WifiRelayNotSwitchedOffException`, `409`)
  - Why: phase 1: switching off is not compared with the tools' old relay fields (`Tool.ipAddress`) – switching off a
    relay that a tool still switches over them cuts the tool's power while its usage is billed on; accepted until the
    tool switches over to the WLAN relay, where a rule blocks it (decided 2026-12-24, issue #51). Only a confirmed off
    counts – an answer that is not the expected one is no answer, as for WR-6 (decided 2026-12-26, issue #51).
- **WR-8** – A WLAN relay is deleted only after it was switched off (WR-7) – unless staff delete it without switching
  off („Trotzdem löschen“)
  - Enforced in: `WifiRelayDelete` use case – without force it switches off first and deletes only when the relay
    confirmed (`WifiRelayNotSwitchedOffException`, `409`, nothing deleted, no event); with force (`?force=true`) the
    relay is not called and the row is deleted at once
  - Why: „Trotzdem löschen“ for a relay that is broken, gone or unplugged – staff switch it off by hand or pull the plug
    first, as the dialog says (decided 2026-12-14, issue #28)

## Domain Events

| Event | Payload |
| --- | --- |
| `WIFI_RELAY_CREATED` | id, type, ipAddress, socketName |
| `WIFI_RELAY_UPDATED` | id, type, ipAddress, socketName |
| `WIFI_RELAY_DELETED` | id, switchedOff (`true` when the relay confirmed the off command, `false` for „Trotzdem löschen“) |

Switching off writes no event – it changes no row; `WifiRelayClient` logs each switch-off and its result at `info`.
