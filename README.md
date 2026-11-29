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

The [development guide](development.md) covers running components outside Docker, checks, optional example data,
and resetting the local database. The database is left empty by default.

## Documentation

- [Deployment](deployment.md)
- [Open tasks](docs/aufgaben.md)
- [Decisions](docs/entscheidungen.md)
- [Backend domain overview](schaffbar-backend/core-pos/docs/ddd-overview.md)
- [Database overview](schaffbar-backend/core-pos/docs/database.md)
- [Portal overview](schaffbar-portal/README.md)
- [Agent instructions](AGENTS.md)

## Agent instructions

Coding agents should start with [AGENTS.md](AGENTS.md), then read the project-specific instructions for every affected
project:

- [Backend instructions](schaffbar-backend/AGENTS.md)
- [Portal instructions](schaffbar-portal/AGENTS.md)

Shared skills and pipeline roles live in [.agents/](.agents/). The `CLAUDE.md` and `.claude/` files are compatibility
adapters, not separate sources of rules.
