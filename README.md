# User Authentication Service

A fully functional user authentication microservice built with **Express.js**, **TypeORM**, **Inversify (DI)**, and **PostgreSQL**. Implements user registration, JWT-based authentication, and profile management following **12-factor app** principles.

---

## Features

- **User Registration** with email validation and password strength requirements
- **JWT Authentication** with configurable expiry
- **Profile Management** (get & update, protected routes)
- **Password Hashing** via scrypt with random salt
- **Rate Limiting** on login endpoint
- **OpenAPI / Swagger** documentation at `/api/docs`
- **Docker Compose** for local development (PostgreSQL included)
- **Playwright Smoke Tests** for end-to-end validation
- **Test UI** for manual API testing via browser
- **12-Factor App** compliant (env-based config, stateless processes, port binding)

---

## Tech Stack

| Component       | Technology                          |
|-----------------|-------------------------------------|
| Runtime         | Node.js 18+ with TypeScript         |
| Framework       | Express.js + inversify-express-utils |
| Database        | PostgreSQL 16 + TypeORM             |
| DI Container    | Inversify                           |
| Auth            | JWT (jsonwebtoken)                  |
| Validation      | class-validator + class-transformer |
| API Docs        | Swagger UI (OpenAPI 3.0)            |
| Testing         | Playwright (smoke / E2E)            |
| Containerization| Docker + Docker Compose             |

---

## Quick Start

### Prerequisites

- **Node.js** 18+ and **Yarn**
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

Open `test-ui/index.html` in your browser for a visual interface to test all API endpoints.

### 5. Run smoke tests

```bash
npm run test
```

This runs the full Playwright smoke test suite against the running API.

---

## API Endpoints

| Method | Endpoint              | Auth     | Description               |
|--------|-----------------------|----------|---------------------------|
| GET    | `/api/health-check`   | No       | Service health check      |
| POST   | `/api/users/register` | No       | Register a new user       |
| POST   | `/api/users/login`    | No       | Login and get JWT token   |
| GET    | `/api/users/profile`  | Bearer   | Get current user profile  |
| PUT    | `/api/users/profile`  | Bearer   | Update user profile       |
| GET    | `/api/docs`           | No       | Swagger UI documentation  |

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

| Variable          | Default                                      | Description                 |
|-------------------|----------------------------------------------|-----------------------------|
| `PORT`            | `9002`                                       | Server port                 |
| `NODE_ENV`        | `development`                                | Environment                 |
| `DATABASE_HOST`   | `localhost`                                  | PostgreSQL host             |
| `DATABASE_PORT`   | `5433`                                       | PostgreSQL port             |
| `DATABASE_NAME`   | `case_study_db`                              | Database name               |
| `DATABASE_USER`   | `postgres`                                   | Database user               |
| `DATABASE_PASSWORD`| `postgres`                                  | Database password           |
| `JWT_SECRET`      | `local-dev-jwt-secret-change-in-production`  | JWT signing secret          |
| `JWT_EXPIRES_IN`  | `24h`                                        | JWT token expiry            |

---

## Project Structure

```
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

## Design Decisions

1. **Inversify DI** — Clean separation of concerns; services, repositories, and controllers are bound via interface tokens.
2. **Repository Pattern** — Data access is abstracted behind interfaces, making it easy to swap implementations or mock for tests.
3. **scrypt for password hashing** — Node.js native, no external dependencies. Salt is stored alongside the hash (`hash.salt` format).
4. **JWT stored client-side** — Stateless authentication following REST principles.
5. **class-validator** — Declarative validation with decorators on DTOs.
6. **Rate limiting** — Login endpoint is rate-limited to 10 attempts per 15 minutes.
7. **TypeORM `synchronize: true`** — Auto-creates tables in development. Should be replaced with migrations in production.
8. **12-Factor compliance** — Config via env vars, stateless processes, port binding, dev/prod parity via Docker.

---

## Security

- Passwords hashed with scrypt + random salt (never stored in plain text)
- JWT tokens with configurable expiry
- Authorization header required for protected routes
- Input validation on all endpoints
- Rate limiting on login to prevent brute force
- Passwords never returned in API responses

---

## License

MIT
