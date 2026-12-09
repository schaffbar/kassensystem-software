# Shelly 1 Gen3 mock

A fake Shelly 1 Gen3 WLAN relay for local development: one switch (`id` 0), its state kept in memory, every request
and every switch change logged. Python standard library only (`shelly_mock.py`).

## Start

Service `shelly-mock` in `../docker-compose.yml`, in the profile `dev`: it starts with `SCHAFFBAR_ENV=dev` in
`infrastructure/.env` (which sets `COMPOSE_PROFILES`), never on the workshop server (`SCHAFFBAR_ENV=prod`):

```bash
docker compose up -d                        # everything, mock included
docker compose up -d shelly-mock
docker compose logs -f shelly-mock          # see what was switched
```

## Address

| From                                                         | URL                                              |
| ------------------------------------------------------------ | ------------------------------------------------ |
| the backend container (`backend` is in the network `shelly`) | `http://172.28.10.10`                            |
| the backend from the IDE, Docker in WSL or Linux             | `http://172.28.10.10`                            |
| a browser on Windows, Docker Desktop                         | `http://localhost:8090` (not usable as relay IP) |

The backend takes a relay only as an IPv4 address without a port (`IpAddress`), so the mock has the fixed IP
`172.28.10.10` on port 80 – enter it as the relay IP of a tool. The subnet `172.28.10.0/24` is set in the compose file.

## API

| Request                                                    | Answer                                                               |
| ---------------------------------------------------------- | -------------------------------------------------------------------- |
| `GET /rpc/Switch.Set?id=0&on=true`                         | `{"was_on": false}`                                                  |
| `GET /rpc/Switch.Toggle?id=0`                              | `{"was_on": true}`                                                   |
| `GET /rpc/Switch.GetStatus?id=0`                           | `{"id": 0, "source": "HTTP_in", "output": true, "temperature": {…}}` |
| `GET /rpc/Shelly.GetDeviceInfo`, `GET /shelly`             | device info (`model` `S3SW-001X16EU`, `gen` 3, firmware `2.2.0`)                       |
| `GET /rpc/Shelly.GetStatus`                                | `{"switch:0": {…}}`                                                  |
| `POST /rpc/<Method>` with the params as JSON               | as the GET form                                                      |
| `POST /rpc` with `{"id": 1, "method": "…", "params": {…}}` | `{"id": 1, "src": "…", "result": {…}}` or `"error"`                  |
| `GET /relay/0?turn=on\|off\|toggle`, `GET /relay/0`        | the Gen1 API (`WlanRelaisType.SHELLY_1`): `{"ison": true, …}`        |

Errors as on the device: unknown method → 404 `{"code": 404, "message": "No handler for …"}`, missing or wrong
argument → 500 with code `-103`, a switch other than 0 → 500 with code `-105`. The HTTP status codes of the errors are
modelled on the Gen2+ API docs, not checked against a real device.

Not mocked: authentication, `toggle_after` (auto off), inputs, webhooks, WebSocket and MQTT.

## Settings

Environment variables of the service:

- `SHELLY_INITIAL_ON` (`true` / `false`, default `false`),
- `SHELLY_MAC` (default`8CBFEA9E1F20`, gives the device id `shelly1g3-8cbfea9e1f20`),
- `SHELLY_NAME`.

## Testing failures

- relay not reachable (connection timeout): `docker compose stop shelly-mock`
- a second relay: copy the service with another `ipv4_address` from the subnet
