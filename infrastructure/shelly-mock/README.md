# Shelly 1 Gen3 mock

A fake Shelly 1 Gen3 WLAN relay for local development: one switch (`id` 0), its state kept in memory, every request
and every switch change logged. Python standard library only (`shelly_mock.py`). Three of them run, one container each.

## Start

Services `shelly-1`, `shelly-2`, `shelly-3` in `../docker-compose.yml`, built from the template `x-shelly-mock`, in
the profile `dev`: they start with `SCHAFFBAR_ENV=dev` in `infrastructure/.env` (which sets `COMPOSE_PROFILES`), never
on the workshop server (`SCHAFFBAR_ENV=prod`):

```bash
docker compose up -d                            # everything, mocks included
docker compose up -d shelly-1 shelly-2 shelly-3
docker compose logs -f shelly-1 shelly-2 shelly-3   # see what was switched
```

## Address

| Service    | Relay IP (backend container, backend from the IDE with Docker in WSL or Linux) | Windows (browser, Bruno), Docker Desktop | At start |
| ---------- | ------------------------------------------------------------------------------ | ---------------------------------------- | -------- |
| `shelly-1` | `172.28.10.10`                                                                 | `http://localhost:8090`                  | off      |
| `shelly-2` | `172.28.10.11`                                                                 | `http://localhost:8091`                  | on       |
| `shelly-3` | `172.28.10.12`                                                                 | `http://localhost:8092`                  | off      |

The backend takes a relay only as an IPv4 address without a port (`IpAddress`), so each mock has a fixed IP on port 80 –
enter it as the relay IP of a tool, or as the IP address of a WLAN relay (`/wifi-relays`) of any type: each mock answers
both APIs. `localhost:<port>` is not usable as relay IP. The example data (`core-pos/data/`) has one WLAN relay per
mock: `172.28.10.10` `SHELLY_1_GEN3`, `172.28.10.11` `SHELLY_1`, `172.28.10.12` `SHELLY_1`. The subnet `172.28.10.0/24`
is set in the compose file (`backend` is in the network `shelly`).

## API

Requests for manual testing: Bruno folder `schaffbar-backend/core-pos/api/shelly/` (`{{shelly_url}}` of the
environment `local`).

| Request                                                    | Answer                                                               |
| ---------------------------------------------------------- | -------------------------------------------------------------------- |
| `GET /rpc/Switch.Set?id=0&on=true`                         | the RPC API (`WlanRelaisType.SHELLY_1_GEN3`): `{"was_on": false}`    |
| `GET /rpc/Switch.Toggle?id=0`                              | `{"was_on": true}`                                                   |
| `GET /rpc/Switch.GetStatus?id=0`                           | `{"id": 0, "source": "HTTP_in", "output": true, "temperature": {…}}` |
| `GET /rpc/Shelly.GetDeviceInfo`, `GET /shelly`             | device info (`model` `S3SW-001X16EU`, `gen` 3, firmware `2.2.0`)     |
| `GET /rpc/Shelly.GetStatus`                                | `{"switch:0": {…}}`                                                  |
| `POST /rpc/<Method>` with the params as JSON               | as the GET form                                                      |
| `POST /rpc` with `{"id": 1, "method": "…", "params": {…}}` | `{"id": 1, "src": "…", "result": {…}}` or `"error"`                  |
| `GET /relay/0?turn=on\|off\|toggle`, `GET /relay/0`        | the Gen1 API (`WlanRelaisType.SHELLY_1`): `{"ison": true, …}`        |

The detail page of a WLAN relay asks its state – the backend sends only `GET /relay/0` (`SHELLY_1`, field `ison`) or
`GET /rpc/Switch.GetStatus?id=0` (`SHELLY_1_GEN3`, field `output`) and switches nothing (WR-5); the connection test
asks the same. „Relais ausschalten“ and „Relais löschen“ (before the delete, unless „Trotzdem löschen“) send the off
command of the type (WR-7): `GET /relay/0?turn=off` (`SHELLY_1`, confirmed by `"ison": false`) or
`GET /rpc/Switch.Set?id=0&on=false` (`SHELLY_1_GEN3`, confirmed by `"was_on"`) – the mock's log shows the switch.

Errors as on the device: unknown method → 404 `{"code": 404, "message": "No handler for …"}`, missing or wrong
argument → 500 with code `-103`, a switch other than 0 → 500 with code `-105`. The HTTP status codes of the errors are
modelled on the Gen2+ API docs, not checked against a real device.

Not mocked: authentication, `toggle_after` (auto off), inputs, webhooks, WebSocket and MQTT.

## Settings

Environment variables of a service (set per mock in the compose file):

- `SHELLY_INITIAL_ON` (`true` / `false`, default `false`),
- `SHELLY_MAC` (default`8CBFEA9E1F20`, gives the device id `shelly1g3-8cbfea9e1f20`),
- `SHELLY_NAME`.

## Testing failures

- relay not reachable (connection timeout): `docker compose stop shelly-3` – the WLAN relay `172.28.10.12` then shows
  "Antwortet nicht" (within the connect timeout of the backend, WR-6), and „Relais ausschalten“ and „Relais löschen“
  show „Relais antwortet nicht“ (WR-7, WR-8)
- another relay: copy `shelly-3` in the compose file as `shelly-4` with the next `ipv4_address`, port and `SHELLY_MAC`
