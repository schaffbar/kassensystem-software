# Development

For the complete application in Docker, follow the [local quick start](README.md#local-quick-start).

## Running outside Docker

Install Node.js 24 and npm for the portal, and JDK 25 and Maven for the backend. Backend integration tests also need
Docker. Start PostgreSQL using the quick-start configuration, for example with `docker compose up -d postgres` from
`infrastructure/`. If the Docker backend is running, stop it before starting a local backend so both do not use
port 5000.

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

The portal development server runs at http://localhost:4200 and expects the backend at http://127.0.0.1:5000.

## Checks

Run checks in separate terminals from the respective project folders: `npm run check` for the portal and `mvn -q test`
for the backend. `mvn -q compile` compiles the backend without running tests.

## Commit messages

Start each commit subject with a bracketed module name for the primary area changed, followed by a concise description.
Use labels such as `[docs]`, `[claude]`, `[frontend]` or `[infra]`. For changes spanning multiple modules, choose the
main module.

## Optional example data

The database is left empty by default. To populate a **fresh local development database** after starting the backend,
install Node.js 24 and run from the repository root:

```bash
cd infrastructure
node seed.mjs
```

The script uses the local backend at `127.0.0.1:5000`; set `SCHAFFBAR_SEED_PORT` if it uses another local port.
Never point it at a backend connected to a production database. It checks that the customer, tool, RFID reader, tag,
assignment and assignment-history collections are empty before writing. This is not a complete database emptiness
check or a concurrency lock: use a fresh, isolated development database without other writers.

The seed creates 20 customers, four tools, four readers and two tags with fictitious device identifiers. It also
creates a tag assignment and an open session with one finished and one running visit via the API. Visit times are the
time of seeding.

Each API request commits separately. If the seed fails, it reports the error and may leave partial data; inspect the
development database and start with a fresh one before retrying. It never deletes existing data.

## Resetting the local database

**This permanently deletes the Compose PostgreSQL volume and all data in it.** Use this only for an isolated local
development database whose data can be discarded. Stop any backend running outside Docker before resetting it.

From the repository root, with the local `infrastructure/.env` already configured:

```bash
cd infrastructure
docker compose down --volumes
docker compose up --build -d
```

The backend creates the schema through Flyway on startup; wait for it to start before using the application or running
the optional seed. The new database has no example data unless you explicitly add it.

## Portal dependency upgrades

Prerequisite: check the Node.js version required by the target Angular version and upgrade Node first:

```bash
npm view @angular/core@latest engines
nvm install 24
nvm use 24
npm install -g @angular/cli@latest
ng version
```

Start with a clean Git working tree and commit after each step. Replace `<major>` with the target Angular major version,
for example `22`.

```bash
cd schaffbar-portal

ng update                                  # list available updates
npm install -D angular-eslint@latest typescript-eslint@latest
ng update @angular/core@<major> @angular/cli@<major>
ng update @angular/material@<major>
ng update @ngrx/signals@<major>
npm install @ngrx/operators@^<major>

ng update                                  # should report "everything seems to be in order"
npm run lint
npm run build:production
npm test
```

Review the [Angular update guide](https://angular.dev/update-guide) for breaking changes and migration instructions
before completing the upgrade.
