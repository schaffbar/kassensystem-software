# Schaffbar – Kassensystem

Software for the SchaffBar workshop (Werkstatt). People check in and out with RFID tags, tools are unlocked only for
people with the required certification, and stays and tool usages are billed at the end of a workshop session.

## Repository

| Folder | Purpose |
| --- | --- |
| `schaffbar-portal/` | Angular 22 staff portal |
| `schaffbar-backend/core-pos/` | Spring Boot 3.5 backend |
| `infrastructure/` | Docker Compose setup and database initialization |
| `docs/` | tasks, decisions, specifications and setup documentation |
| `.agents/skills/` | shared agent skills |
| `.agents/roles/` | agent pipeline role definitions |

## Local quick start

Docker and Docker Compose are the only requirements for the complete application.

```bash
cd infrastructure
cp .env.example .env
docker compose up --build -d
```

Use the values in `infrastructure/.env.example` for local configuration. The services are available on:

| Service | Address |
| --- | --- |
| Staff portal | http://localhost:8080 |
| Backend API | http://localhost:5000 |
| PostgreSQL | localhost:5432 |

Stop the application with:

```bash
cd infrastructure
docker compose down
```

Do not add `-v` to `docker compose down` unless the local database volume may be deleted.

## Development

For development outside Docker, install Node.js 24 and npm for the portal, and JDK 25 and Maven for the backend.
Backend integration tests also need Docker. Start PostgreSQL using the quick-start configuration above, for example
with `docker compose up -d postgres` from `infrastructure/`. If the Docker backend is running, stop it before
starting a local backend so both do not use port 5000.

From `schaffbar-backend/core-pos/`, set the datasource values to match `infrastructure/.env` and start the backend.
For example, with the unchanged local example values in a Bash shell:

```bash
cd schaffbar-backend/core-pos
export SCHAFFBAR_DS_URL=jdbc:postgresql://localhost:5432/schaffbar
export SCHAFFBAR_DS_USERNAME=schadmin
export SCHAFFBAR_DS_PASSWORD=change-me
export SPRING_PROFILES_ACTIVE=dev
mvn spring-boot:run
```

In another terminal, install the portal dependencies and start its development server:

```bash
cd schaffbar-portal
npm ci
npm start
```

The portal development server runs at http://localhost:4200 and expects the backend at
http://127.0.0.1:5000.

Run checks in separate terminals from the respective project folders: `npm run check` for the portal and
`mvn -q test` for the backend. `mvn -q compile` compiles the backend without running tests.

## Documentation

- [Deployment](deployment.md)
- [Open tasks](docs/aufgaben.md)
- [Decisions](docs/entscheidungen.md)
- [Backend domain overview](schaffbar-backend/core-pos/docs/ddd-overview.md)
- [Database overview (German)](schaffbar-backend/core-pos/docs/datenbank.md)
- [Agent instructions](AGENTS.md)

## Agent instructions

Coding agents should start with [AGENTS.md](AGENTS.md), then read the project-specific instructions for every affected
project:

- [Backend instructions](schaffbar-backend/AGENTS.md)
- [Portal instructions](schaffbar-portal/AGENTS.md)

Shared skills and pipeline roles live in [.agents/](.agents/). The `CLAUDE.md` and `.claude/` files are compatibility
adapters, not separate sources of rules.
