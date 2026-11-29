# SchaffBar Portal

The staff portal for the SchaffBar workshop. It provides the interfaces for managing people, RFID tags and readers,
tools and certifications, workshop sessions, and the workshop dashboard.

## Features

- **Dashboard:** active workshop visits and currently running tools
- **People:** contact and address data, RFID tags, certifications, and open sessions
- **Tools:** tool data, WLAN relays, RFID readers, instructors, and certifications
- **RFID readers:** reader configuration and device state
- **RFID tags:** registered tags and assignment to people

The UI is available in German and English. German is the primary language.

## Technology

- Angular 22
- Angular Material M3
- NgRx signal store
- ngx-translate
- zod
- TypeScript 6
- Vitest

The application uses standalone components, Angular signals, zoneless change detection, and lazy-loaded routes.

## Project Structure

```text
src/app/
├── core/             # Application shell and shared infrastructure
├── dashboard/        # Workshop overview
├── users/            # People and their RFID assignments and certifications
├── tools/            # Tools, certifications and hardware
├── rfid-readers/     # RFID reader management
├── rfid-tags/        # RFID tag management
└── shared/           # Shared models, API clients, components and dialogs
```

Features are isolated from one another. They may import their own code and code from `shared/`; `shared/` must not
import feature code. The boundary is enforced by ESLint for configured features.

## Getting Started

The supported Node.js version is defined in [.nvmrc](.nvmrc). Use a Node version manager or install Node.js 24.

```bash
cd schaffbar-portal
npm ci
npm start
```

The development server runs at <http://localhost:4200>. It expects the backend at
<http://127.0.0.1:5000> unless configured otherwise.

For the complete Docker setup, use the [local quick start](../README.md#local-quick-start). The Docker Compose setup
serves the portal at <http://localhost:8080>.

## Commands

```bash
npm start                                                # development server
npm run build                                            # development build
npm run build:production                                 # production build
npm run lint                                             # ESLint
npm test                                                 # Vitest
npm run check                                            # lint, formatting, types, tests and build
npx prettier --write <files>                             # format changed files
npx ng test --watch=false --include 'src/app/users/**/*.spec.ts'
```

Run `npm run check` before handing over a change.

## Development Guidelines

The project conventions are documented in [AGENTS.md](AGENTS.md). Additional implementation guidance is available in:

- [feature skill](../.agents/skills/feature/SKILL.md)
- [API skill](../.agents/skills/api/SKILL.md)
- [component skill](../.agents/skills/component/SKILL.md)
- [dialog skill](../.agents/skills/dialog/SKILL.md)
- [design skill](../.agents/skills/design/SKILL.md)
- [testing skill](../.agents/skills/testing/SKILL.md)
- [browser verification skill](../.agents/skills/verify-ui/SKILL.md)

Dependency upgrades are described in the [development guide](../development.md#portal-dependency-upgrades).
