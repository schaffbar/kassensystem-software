# WifiRelay

**Aggregate Root:** `WifiRelay`

**Identity:** `WifiRelayId` (UUID)

A WLAN relay switches the power of a tool over HTTP (UI: „WLAN-Relais“). Introduced next to the old relay fields of
the tool (`Tool.wlanRelaisType`, `Tool.ipAddress`, T-4 … T-7), which still switch the tool: a relay has no tool yet –
the tool switches over to it in a later step of issue #28.

## Attributes

| Field | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID` | PK |
| `type` | `WifiRelayType` | `@NotNull` enum (WR-1) |
| `ipAddress` | `String` | `@NotBlank`, `@Column(unique = true)`, read as `IpAddress` (WR-2, WR-3) |
| `socketName` | `String` | optional, free text – the label of the socket, no rule (as `RfidReader.socketName`) |
| `createdAt` | `Instant` | `@NotNull` |
| `updatedAt` | `Instant` | `@Version` |

**Enum:** `WifiRelayType` – a copy of the tool's `WlanRelaisType`; both stay until the tool fields are removed (#28)

| Value | Protocol | Path | On | Off |
| --- | --- | --- | --- | --- |
| `SHELLY_1` | `http` | `/relay/0?` | `turn=on` | `turn=off` |
| `SHELLY_2` | `http` | `/relay/0?` | `turn=on` | `turn=off` |
| `SHELLY_1_GEN3` | `http` | `/rpc/Switch.Set?` | `id=0&on=true` | `id=0&on=false` |

The relay is switched by `<protocol>://<ipAddress><path><on or off>`.

## Commands

| Command | Fields | Use case |
| --- | --- | --- |
| `CreateWifiRelayCommand` | type (`WifiRelayType`), ipAddress (`IpAddress`), socketName | `WifiRelayCreate` |
| `UpdateWifiRelayCommand` | id (`WifiRelayId`), type (`WifiRelayType`), ipAddress (`IpAddress`), socketName | `WifiRelayUpdate` |

## Business Rules / Invariants

- **WR-1** – A WLAN relay has a type
  - Enforced in: Bean Validation `@NotNull` on `CreateWifiRelayCommand`, `UpdateWifiRelayCommand` and their request
    bodies (`400`)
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
  - Enforced in: `WifiRelayType`; nothing in the backend reads them yet – `/device/init` still reads the tool's
    `WlanRelaisType` (T-6, T-23)

## Domain Events

| Event | Payload |
| --- | --- |
| `WIFI_RELAY_CREATED` | id, type, ipAddress, socketName |
| `WIFI_RELAY_UPDATED` | id, type, ipAddress, socketName |
