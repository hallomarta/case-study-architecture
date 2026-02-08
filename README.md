# User Authentication Service

A fully functional user authentication microservice built with **Express.js**, **TypeORM**, **Inversify (DI)**, and **PostgreSQL**. Implements user registration, JWT-based authentication, and profile management following **12-factor app** principles.

---

## Features

- **User Registration** with email validation and password strength requirements
- **JWT Authentication** with configurable expiry, algorithm pinning (HS256), and issuer/audience claims
- **Profile Management** (get & update, protected routes)
- **Password Hashing** via scrypt with random salt and timing-safe comparison
- **Rate Limiting** on login and registration endpoints
- **Security Hardening** — helmet headers, body size limits, CORS allowlist, generic error messages
- **OpenAPI / Swagger** documentation at `/api/docs` (dev only)
- **Docker Compose** for local development (PostgreSQL included)
- **GitHub Codespaces** — one-click cloud development environment via `.devcontainer`
- **GitHub Actions CI** — build, lint, E2E tests, and Docker build on every push/PR
- **Playwright Smoke Tests** for end-to-end validation
- **Test UI** for manual API testing via browser (dev only)
- **12-Factor App** compliant (env-based config, stateless processes, port binding)

---

## Tech Stack

| Component       | Technology                          |
|-----------------|-------------------------------------|
| Runtime         | Node.js 22 with TypeScript 5.7      |
| Framework       | Express.js + inversify-express-utils |
| Database        | PostgreSQL 17 + TypeORM             |
| DI Container    | Inversify                           |
| Auth            | JWT (jsonwebtoken) with HS256       |
| Validation      | class-validator + class-transformer |
| Security        | helmet, express-rate-limit          |
| API Docs        | Swagger UI (OpenAPI 3.0)            |
| Testing         | Playwright (smoke / E2E)            |
| CI/CD           | GitHub Actions                      |
| Containerization| Docker + Docker Compose             |
| Cloud Dev       | GitHub Codespaces (devcontainer)    |

---

## Quick Start

### Prerequisites

- **Node.js** 22+ and **npm**
- **Docker** and **Docker Compose**
- **Make** (pre-installed on macOS/Linux)

### 1. Initialize the project

```bash
make init
```

This will:
- Create `.env` from `env.example` (if not exists)
- Install all Node.js dependencies
- Install Playwright browsers
- Start PostgreSQL via Docker Compose
- Build TypeScript

### 2. Start development server

```bash
make dev
```

The API will be available at **http://localhost:9002/api**

### 3. Open API documentation

Visit **http://localhost:9002/api/docs** for the interactive Swagger UI.

### 4. Open the Test UI

Visit **http://localhost:9002/test-ui** for a visual interface to test all API endpoints.

### 5. Run smoke tests

```bash
npm run test
```

This runs the full Playwright smoke test suite against the running API.

---

## GitHub Codespaces

This project includes full **GitHub Codespaces** support. Click the green **"Code"** button on the repo, select **"Codespaces"**, and create a new codespace. The environment will:

1. Spin up a Node.js 22 dev container with PostgreSQL 17 as a sidecar service
2. Install all dependencies (`npm install`)
3. Build TypeScript and start the server automatically
4. Forward port **9002** and open the API in your browser

Everything works out of the box — no local Docker or Node.js installation required.

The devcontainer config lives in `.devcontainer/` (Dockerfile, docker-compose.yml, devcontainer.json, start.sh).

---

## API Endpoints

| Method | Endpoint              | Auth     | Description               |
|--------|-----------------------|----------|---------------------------|
| GET    | `/api/health-check`   | No       | Service health check      |
| POST   | `/api/users/register` | No       | Register a new user       |
| POST   | `/api/users/login`    | No       | Login and get JWT token   |
| GET    | `/api/users/profile`  | Bearer   | Get current user profile  |
| PUT    | `/api/users/profile`  | Bearer   | Update user profile       |
| GET    | `/api/docs`           | No       | Swagger UI (dev only)     |

### Register

```bash
curl -X POST http://localhost:9002/api/users/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "SecurePass1",
    "firstName": "John",
    "lastName": "Doe"
  }'
```

### Login

```bash
curl -X POST http://localhost:9002/api/users/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "SecurePass1"
  }'
```

### Get Profile (with token)

```bash
curl http://localhost:9002/api/users/profile \
  -H "Authorization: Bearer <your-jwt-token>"
```

### Update Profile

```bash
curl -X PUT http://localhost:9002/api/users/profile \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <your-jwt-token>" \
  -d '{"firstName": "Jane", "lastName": "Smith"}'
```

---

## Environment Variables

All configuration comes from environment variables (12-factor app principle). See `env.example`:

| Variable           | Default                                      | Description                               |
|--------------------|----------------------------------------------|-------------------------------------------|
| `PORT`             | `9002`                                       | Server port                               |
| `NODE_ENV`         | `development`                                | Environment (`development` / `production`)|
| `DATABASE_HOST`    | `localhost`                                  | PostgreSQL host                           |
| `DATABASE_PORT`    | `5433`                                       | PostgreSQL port (host-side)               |
| `DATABASE_NAME`    | `case_study_db`                              | Database name                             |
| `DATABASE_USER`    | `postgres`                                   | Database user                             |
| `DATABASE_PASSWORD`| `postgres`                                   | Database password                         |
| `JWT_SECRET`       | *(required — no default)*                    | JWT signing secret                        |
| `JWT_EXPIRES_IN`   | `24h`                                        | JWT token expiry (allowlist: 1h–24h)      |
| `CORS_ORIGINS`     | `http://localhost:9002`                      | Comma-separated allowed CORS origins      |

---

## Project Structure

```
├── .devcontainer/            # GitHub Codespaces / devcontainer config
│   ├── devcontainer.json
│   ├── docker-compose.yml
│   ├── Dockerfile
│   └── start.sh
├── .github/
│   ├── copilot-instructions.md   # Copilot context for this project
│   └── workflows/
│       └── ci.yml                # CI pipeline (build, test, Docker)
├── src/
│   ├── index.ts              # Application entry point
│   ├── swagger.ts            # OpenAPI 3.0 specification
│   ├── typeormconfig.ts      # Database configuration
│   ├── controllers/          # HTTP request handlers
│   │   └── user-controller.ts
│   ├── dto/                  # Data Transfer Objects + validation
│   │   ├── register-user.dto.ts
│   │   ├── login-user.dto.ts
│   │   └── update-profile.dto.ts
│   ├── entities/             # TypeORM entities
│   │   └── user.ts
│   ├── lib/                  # Shared utilities and DI types
│   │   ├── base-controller.ts
│   │   └── types.ts
│   ├── middleware/            # Express middleware
│   │   └── auth.ts           # JWT authentication middleware
│   ├── repositories/         # Data access layer
│   │   └── user-repository.ts
│   └── services/             # Business logic
│       ├── password-manager-service.ts
│       └── user-service.ts
├── test-ui/                  # Test UI & Playwright smoke tests
│   ├── index.html            # Visual API testing interface
│   ├── smoke.spec.ts         # Playwright smoke tests
│   └── playwright.config.ts  # Playwright configuration
├── inversify.config.ts       # Dependency injection container
├── docker-compose.yml        # Local development environment
├── Dockerfile                # Production container build
├── Makefile                  # Development commands
├── env.example               # Environment variable template
└── .env                      # Local environment (gitignored)
```

---

## Make Commands

| Command       | Description                                          |
|---------------|------------------------------------------------------|
| `make init`   | Full project initialization (deps, DB, build)        |
| `make dev`    | Start dev server with hot reload                     |
| `make start`  | Start all services via Docker Compose                |
| `make stop`   | Stop all services                                    |
| `make test`   | Run Playwright smoke tests                           |
| `make build`  | Build TypeScript                                     |
| `make clean`  | Remove containers, volumes, dist, node_modules       |
| `make logs`   | View Docker Compose logs                             |
| `make db`     | Start only the PostgreSQL database                   |

---

## Changes from the Original Project Scaffold

The original repository was a **commented-out scaffold** with only file skeletons, placeholder imports, and references to private packages (`@marta/eventbus`, `@marta/release-scripts`, `@aws-sdk/client-ssm`). The following changes were made to turn it into a working, production-aware service:

### Implemented (was empty / commented out)

| What | Why |
|------|-----|
| **User entity** (`src/entities/user.ts`) — UUID PK, email (unique), password, name fields, timestamps | To define the database schema for user records |
| **UserRepository** — `findByEmail`, `findById`, `create`, `update` | To abstract data access behind an interface for clean DI |
| **PasswordManagerService** — scrypt hashing with random salt | To securely hash and compare passwords without external deps |
| **UserService** — register, authenticate, getProfile, updateProfile | To contain all business logic in a testable service layer |
| **UserController** — REST endpoints for register, login, profile | To expose the service via HTTP with proper error handling |
| **Auth middleware** — JWT Bearer token validation | To protect routes that require authentication |
| **DTOs** — RegisterUserDto, LoginUserDto, UpdateProfileDto with class-validator | To validate input at the service layer using decorators |
| **Inversify DI wiring** — TYPES symbols + container bindings | To connect interfaces to implementations via dependency injection |
| **TypeORM config** — DataSource from environment variables | To configure the database connection following 12-factor principles |
| **App entry point** (`src/index.ts`) — Express + Inversify bootstrap | To wire everything together and start the HTTP server |

### Added (not in original scaffold)

| What | Why |
|------|-----|
| **OpenAPI / Swagger spec** (`src/swagger.ts`) + Swagger UI at `/api/docs` | To provide interactive API documentation for developers |
| **Docker Compose** (`docker-compose.yml`) with PostgreSQL | To enable one-command local development with all dependencies |
| **Dockerfile** — multi-stage production build with non-root user | To create a minimal, secure container image for deployment |
| **.devcontainer/** — GitHub Codespaces support | To enable one-click cloud development without any local setup |
| **Makefile** with `init`, `dev`, `test`, `clean`, etc. | To standardize developer workflow commands |
| **Playwright smoke tests** (`test-ui/smoke.spec.ts`) — 11 end-to-end tests | To verify all API endpoints work correctly against a live server |
| **Test UI** (`test-ui/index.html`) — browser-based API tester | To allow manual testing without curl or Postman |
| **dotenv** integration with startup validation | To enforce required env vars (JWT_SECRET, DATABASE_HOST, DATABASE_NAME) at boot |
| **GitHub Actions CI** (`.github/workflows/ci.yml`) — build, lint, Playwright E2E, Docker build | To validate every push and PR automatically with a full test pipeline |
| **GitHub Copilot instructions** (`.github/copilot-instructions.md`) | To provide AI coding assistants with project-specific architecture context |
| **`helmet`** — security headers middleware | To set Content-Security-Policy, X-Content-Type-Options, and other headers automatically |
| **`express-rate-limit`** on login and register | To prevent brute-force and credential-stuffing attacks |
| **CORS allowlist** via `CORS_ORIGINS` env var | To replace wildcard `*` with a configurable, restrictive origin list |

### Changed from original defaults

| What | Was | Now | Why |
|------|-----|-----|-----|
| **Private npm packages** | `@marta/eventbus`, `@marta/release-scripts`, `@aws-sdk/client-ssm` | Removed | They required private registry access and are not needed for the auth service |
| **Kubernetes deployment** | `deployment.yaml` (K8s Deployment + Service targeting AWS ECR, Kafka, RDS) | Removed | Replaced by GitHub Actions CI and Docker Compose; no K8s deployment needed for this case study |
| **Package manager** | Yarn (with private registry) | npm | To eliminate private registry dependency |
| **Node.js version** | 18 | 22 | To use the current LTS with better performance and ES2022+ features |
| **TypeScript target** | ES5 | ES2022 | To leverage modern JS features and reduce transpilation overhead |
| **PostgreSQL version** | 16 | 17 | To use the latest stable release |
| **TypeScript version** | 5.0 | 5.7 | To benefit from improved type checking and decorator support |
| **JWT secret handling** | Hardcoded fallback `'default-secret'` | Required env var — app exits if missing | To prevent accidental deployment with an insecure default |
| **JWT verification** | No algorithm pinning | `algorithms: ['HS256']` + `issuer` / `audience` claims | To prevent algorithm confusion attacks (e.g. `none` or RS256 substitution) |
| **Password comparison** | `===` string equality | `crypto.timingSafeEqual` | To prevent timing-based side-channel attacks |
| **Error messages** | Leaked internal details (e.g. "user already exists") | Generic messages ("Registration failed", "Invalid credentials") | To prevent email and user enumeration |
| **Body parser** | No size limit | `json({ limit: '10kb' })` | To prevent large-payload DoS attacks |
| **`synchronize: true`** | Always on | Only when `NODE_ENV !== 'production'` | To prevent accidental schema changes in production |
| **Docker container** | Ran as root | Non-root `appuser` | To reduce attack surface if the container is compromised |
| **docker-compose secrets** | Hardcoded in YAML | `${VARIABLE}` references from `.env` | To follow 12-factor config and avoid committed secrets |
| **Swagger / Test UI** | Served in all environments | Only served when `NODE_ENV !== 'production'` | To avoid exposing debug tooling in production |
| **DTO validation** | No max-length constraints | `@MaxLength()` on all string fields | To prevent oversized input from reaching the database |
| **Email handling** | Case-sensitive, no trimming | `.toLowerCase().trim()` on register and login | To prevent duplicate accounts from case/whitespace variations |
| **JWT expiry** | Arbitrary string from env var | Validated against an allowlist (`1h`–`24h`) | To prevent misconfiguration (e.g. `9999h` or invalid values) |

---

## Design Decisions

1. **Inversify DI** — Clean separation of concerns; services, repositories, and controllers are bound via interface tokens.
2. **Repository Pattern** — Data access is abstracted behind interfaces, making it easy to swap implementations or mock for tests.
3. **scrypt for password hashing** — Node.js native, no external dependencies. Salt is stored alongside the hash (`hash.salt` format).
4. **JWT stored client-side** — Stateless authentication following REST principles.
5. **class-validator** — Declarative validation with decorators on DTOs.
6. **Rate limiting** — Login (10/15min) and registration (20/hour) are rate-limited per IP.
7. **TypeORM `synchronize`** — Auto-creates tables in development only. Must use migrations in production.
8. **12-Factor compliance** — Config via env vars, stateless processes, port binding, dev/prod parity via Docker.
9. **Security-first error handling** — Generic messages to prevent enumeration; validation messages only when they contain safe patterns.

---

## Security

- Passwords hashed with scrypt (N=16384, r=8, p=1) + random 16-byte salt, compared via `timingSafeEqual`
- JWT tokens with HS256 algorithm pinning, issuer/audience claims, and configurable expiry
- Authorization header required for protected routes
- `helmet` sets security headers (CSP, HSTS, X-Content-Type-Options, etc.)
- Input validation with max-length constraints on all endpoints
- Rate limiting on login and registration to prevent brute force
- CORS restricted to configured origins (no wildcard in production)
- Request body size limited to 10 KB
- Generic error messages to prevent user/email enumeration
- Passwords never returned in API responses
- Non-root Docker container user
- Swagger UI and Test UI disabled in production
- Required environment variables validated at startup — app exits immediately if missing

---

## License

METin
