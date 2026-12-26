# 0011 – Calls to devices go through a client in `rest.client`

- **Status:** accepted
- **Date:** 25.12.2026

## Context

The detail page of a WLAN relay shows the relay's current state and tests its connection (issue #50) – the first time
the backend itself calls a device. Until then the devices only called the backend (`/device/*`, ADR 0005), and there
was no HTTP client and no place for one: the aggregate's folder holds only its building blocks, `shared/` knows no
feature, a read facade depends on services only. #51 (switch a relay off before it is deleted) and the switch-over of
the tools to the WLAN relay (#28) will call the relays too.

## Decision

- **A call to a device lives in a client** in the package `de.schaffbar.core_pos.rest.client`: a `@Component` per kind
  of device (`WifiRelayClient`), built on Spring's `RestClient` from Boot's injected `RestClient.Builder`
  (`spring-boot-starter-restclient`). It knows the device's protocol – which path, which field of the answer – applies
  the timeouts of the call and returns what the device answered. The place for #51's switching too.
- **A client is used by read facades and use cases only** – never by the domain (aggregates, services), a controller
  or a job – and itself depends on no service, use case, read facade or repository (ArchUnit
  `DependencyArchitectureTest`, section "rest clients"). What the answer means for the application is decided by its
  caller.
- **Its settings come from a `@ConfigurationProperties` record next to it** (`WifiRelayProperties`,
  `application.rest.client.wifi-relay.connect-timeout` and `…read-timeout`) and are set on its own builder – the builder
  bean is a prototype, so they reach no other client; the global `spring.http.clients.*` properties are not used.
- **A device that does not answer is a result, not an error.** The query answers `200` with the result
  (`UNREACHABLE`) – it is what the page shows. ADR 0003 keeps its three kinds of errors; a failed call to a device is
  not a fourth one and never reaches `ApiExceptionHandler` as a `500`. The client logs the reason at `info`.
- **The read facade's read-only transaction waits for the device**, up to the client's timeouts (connect and read
  timeout) – the call is made inside the `@Query`. Accepted: the counter is one user, and with `open-in-view` the
  request holds its database connection until it ends anyway, so loading the relay first and calling it outside the
  transaction would free nothing.

## Consequences

- First client: `WifiRelayClient` – the state of a WLAN relay for `GET /wifi-relays/{id}/state` and
  `/connection-test` (WR-5, WR-6).
- A client is tested against a fake device on the test machine (the JDK's `HttpServer`, a `ServerSocket`): paths,
  fields, the timeouts, that it only asks; read facades and use cases mock it.
- A device's address comes without a port (`IpAddress`); a client's test reaches its fake device through a
  package-private constructor – the API offers no way to send a port.
- The backend container must reach the devices' network (`192.168.10.x` in the workshop).
- The rules in detail: skills `backend-use-case`, `backend-aggregate`, `backend-rest-api` and `backend-testing`.
