# Design Document - User Authentication Service

## Overview

The User Authentication Service is a Node.js and TypeScript REST API for user
registration, login, profile retrieval, profile updates, refresh-token based
sessions, logout, and password reset. The implementation follows a layered
architecture: Express owns HTTP routing and middleware, Inversify owns dependency
injection for services and repositories, TypeORM owns persistence, and Jest plus
Supertest verify behavior.

The service exposes the required README endpoints under `/users`:

| Method | Path                            | Auth | Purpose                                  |
| ------ | ------------------------------- | ---- | ---------------------------------------- |
| POST   | `/users/register`               | No   | Register a new user                      |
| POST   | `/users/login`                  | No   | Authenticate and issue tokens            |
| GET    | `/users/profile`                | Yes  | Return the authenticated user's profile  |
| PUT    | `/users/profile`                | Yes  | Update `firstName` and/or `lastName`     |
| POST   | `/users/refresh-token`          | No   | Rotate a persisted refresh token         |
| POST   | `/users/logout`                 | No   | Revoke a supplied refresh token          |
| POST   | `/users/password-reset/request` | No   | Generate and deliver a password reset    |
| POST   | `/users/password-reset/confirm` | No   | Reset password using a valid reset token |

Swagger UI is mounted at `/docs`, and the raw OpenAPI document is available at
`/openapi.json`.

## Architectural Decisions

### Express Router Plus Inversify DI

Express `Router` handles route registration, middleware composition, request
parsing, and HTTP responses. Inversify is deliberately limited to dependency
injection for the business and persistence layers.

This keeps HTTP concerns out of the service layer while still allowing service
dependencies to be swapped in tests. `UserController` is constructed with a
`UserService`; `UserServiceImpl` receives repositories, password hashing, and
password reset delivery through injected interfaces.

### App Factory For Testability

`createApp(userController)` builds an Express app without opening a network
listener or initializing a database. `bootstrap()` in `src/index.ts` performs
runtime environment validation, initializes TypeORM, binds the `DataSource`, and
then calls `createApp`.

This separation lets integration tests run against the full routing stack with
an isolated test database while avoiding side effects on import.

### Repository Pattern

Repositories isolate TypeORM queries from business rules:

- `UserRepository` handles user lookup, creation, profile updates, and password
  updates.
- `RefreshTokenRepository` handles token persistence, active-token lookup,
  revocation, user-wide revocation, and expired-token cleanup.
- `PasswordResetTokenRepository` handles reset-token persistence, lookup, and
  invalidation.

The service layer orchestrates workflows and security decisions; repositories
only perform persistence operations.

## Runtime Flow

```mermaid
flowchart TD
    Client["Client"] --> ExpressApp["Express app"]
    ExpressApp --> BodyParser["JSON parser (10kb limit)"]
    BodyParser --> ContentType["JSON content-type guard"]
    ContentType --> UserRouter["/users router"]
    UserRouter --> Validation["DTO validation middleware"]
    UserRouter --> AuthMiddleware["JWT auth middleware"]
    Validation --> UserController["UserController"]
    AuthMiddleware --> UserController
    UserController --> UserService["UserServiceImpl"]
    UserService --> PasswordManager["PasswordManagerService"]
    UserService --> UserRepo["UserRepository"]
    UserService --> RefreshRepo["RefreshTokenRepository"]
    UserService --> ResetRepo["PasswordResetTokenRepository"]
    UserRepo --> DB["TypeORM DataSource"]
    RefreshRepo --> DB
    ResetRepo --> DB
```

## Dependency Injection

The DI container in `inversify.config.ts` binds:

- `TYPES.UserService` -> `UserServiceImpl`
- `TYPES.PasswordManagerService` -> `PasswordManagerServiceImpl`
- `TYPES.PasswordResetTokenDelivery` -> `LogPasswordResetTokenDelivery`
- `TYPES.UserRepository` -> `UserRepositoryImpl`
- `TYPES.RefreshTokenRepository` -> `RefreshTokenRepositoryImpl`
- `TYPES.PasswordResetTokenRepository` -> `PasswordResetTokenRepositoryImpl`
- `TYPES.DB` -> initialized TypeORM `DataSource`, bound during bootstrap

The container does not own Express route registration. This is intentional: the
router remains plain Express and the DI graph remains focused on business
dependencies.

## Data Model

### `users`

The `User` entity stores:

- `id`: UUID primary key
- `email`: unique email, normalized to lowercase before persistence
- `password`: scrypt hash in `<hex-salt>.<hex-hash>` format
- `firstName`
- `lastName`
- `createdAt`
- `updatedAt`

Passwords are never returned from profile DTOs.

### `refresh_tokens`

The `RefreshToken` entity stores:

- `id`: UUID primary key
- `userId`: indexed foreign key to `users`
- `tokenHash`: unique SHA-256 hash of the full refresh JWT
- `expiresAt`
- `createdAt`
- `revokedAt`
- `replacedByTokenId`

Only token hashes are persisted. The plaintext refresh token is returned once to
the client and is required for refresh/logout.

### `password_reset_tokens`

The `PasswordResetToken` entity stores:

- `id`: UUID primary key
- `userId`: indexed foreign key to `users`
- `tokenHash`: unique SHA-256 hash of the plaintext reset token
- `expiresAt`
- `createdAt`
- `usedAt`

Existing reset tokens for a user are invalidated when a new reset is requested
and again after a reset succeeds.

## Database Configuration

`getDataSource()` supports three modes:

| Mode                  | Trigger                                      | Synchronization | Migrations |
| --------------------- | -------------------------------------------- | --------------- | ---------- |
| SQLite                | `DATABASE_TYPE=sqlite`                       | `true`          | Not used   |
| PostgreSQL env config | `DATABASE_HOST` is present                   | Env-controlled  | Yes        |
| PostgreSQL SSM config | No `DATABASE_TYPE=sqlite` and no DB env host | Env-controlled  | Yes        |

For PostgreSQL, `DATABASE_SYNCHRONIZE` controls TypeORM synchronization:

- `DATABASE_SYNCHRONIZE=true`: TypeORM synchronization is enabled and migrations
  are not auto-run.
- Any other value or unset: synchronization is disabled and migrations run on
  initialization.

The repository currently includes an initial TypeORM migration for `users`,
`refresh_tokens`, and `password_reset_tokens`, including foreign keys and indexes
needed by the token workflows.

SQLite is used by tests for fast isolated integration runs. Docker Compose uses
PostgreSQL 16 and passes Postgres-specific environment variables into the app.

## Security Design

### Password Hashing

`PasswordManagerServiceImpl` uses Node's built-in `crypto.scrypt`:

- 32 random bytes of salt per password
- 64-byte derived key
- Stored format: `<hex-salt>.<hex-hash>`
- `timingSafeEqual` for well-formed hashes
- Malformed stored hashes return `false` rather than throwing

This means corrupt or legacy password data is treated as invalid credentials
instead of causing an HTTP 500 during login.

### Access Tokens

Access tokens are JWTs signed with `JWT_SECRET`:

- Payload contains `userId` and `email`
- Algorithm is restricted to `HS256`
- Issuer defaults to `case-study-api`
- Audience defaults to `case-study-users`
- Expiry comes from `JWT_EXPIRES_IN`, defaulting to `1h` in service code

Protected routes require `Authorization: Bearer <token>`. The middleware rejects
missing, malformed, wrong-secret, wrong-shape, wrong-algorithm, wrong-audience,
and wrong-issuer tokens with HTTP 401. Expired access tokens return the explicit
`Token expired` response required by the spec.

### Refresh Tokens

Refresh tokens are also JWTs, but they are stateful because their hashes are
persisted:

- Signed with `JWT_REFRESH_SECRET`
- Payload contains `userId` and a random `jti`
- Algorithm is restricted to `HS256`
- Issuer defaults to `case-study-api`
- Audience defaults to `case-study-refresh-tokens`
- Expiry comes from `JWT_REFRESH_EXPIRES_IN`, defaulting to `7d`
- `tokenHash` is unique in persistence

The random `jti` prevents deterministic same-second refresh tokens for the same
user. On refresh, the service verifies the JWT, validates the payload shape,
checks that the stored token hash is active, confirms the stored `userId` matches
the decoded `userId`, revokes the old token, and issues a replacement token.

Invalid refresh-token responses are intentionally generic: `Invalid refresh
token`.

### Password Reset

Password reset is minimally functional and intentionally delivery-abstracted:

- Request endpoint validates and normalizes email.
- The response is generic so unknown emails are not leaked.
- Existing reset tokens for the user are invalidated.
- A 32-byte random plaintext token is generated.
- Only the SHA-256 token hash is stored.
- Expiry is controlled by `PASSWORD_RESET_EXPIRY_MS`, defaulting to 1 hour.
- The plaintext token is passed to `PasswordResetTokenDelivery`.
- The included `LogPasswordResetTokenDelivery` is development-only. It logs the
  token outside production and refuses to log plaintext tokens when
  `NODE_ENV=production`.
- Confirm endpoint validates token and password, updates the password hash,
  invalidates all reset tokens for the user, and revokes all refresh tokens for
  the user.

### Startup Secret Validation

`bootstrap()` fails early if `JWT_SECRET` or `JWT_REFRESH_SECRET` is missing, and
also fails if the two secrets are identical.

## Input Validation And Sanitization

Validation happens at two layers.

HTTP DTO validation uses `class-validator` and `class-transformer`:

- Email fields are trimmed, lowercased, email-validated, and limited to 255
  characters.
- Passwords are strings with length 8-128 and must contain uppercase, lowercase,
  and numeric characters.
- Names are strings, trimmed, non-empty, and limited to 100 characters.
- Refresh/reset tokens are strings and limited to 1024 characters.
- Unknown properties are rejected with `forbidNonWhitelisted: true`.

Service validation repeats core invariants so the business layer remains safe if
called outside Express middleware.

The app also enforces:

- JSON body size limit of 10kb
- HTTP 415 for non-JSON `POST`, `PUT`, and `PATCH` requests with a content type
- Configurable Express `trust proxy` via `TRUST_PROXY`

## Rate Limiting

The app uses `express-rate-limit`:

- Login attempts are keyed by IP plus normalized email.
- Login rate limiting counts failed requests and skips successful logins.
- Password-reset requests are keyed by IP plus normalized email.
- Password-reset rate limiting counts all reset requests.
- Standard `RateLimit-*` headers are enabled.

The current limiter store is in-memory. This is appropriate for the case study
and single-process local development, but a multi-instance production deployment
should use a shared store such as Redis.

## Error Handling

The service uses typed `AppError` subclasses for expected failures:

| Error class         | HTTP status | Typical cases                                      |
| ------------------- | ----------- | -------------------------------------------------- |
| `BadRequestError`   | 400         | Validation or missing required data                |
| `ConflictError`     | 409         | Duplicate email registration                       |
| `UnauthorizedError` | 401         | Bad credentials or invalid refresh token           |
| `NotFoundError`     | 404         | Missing user during service-level profile handling |
| Unknown/unexpected  | 500         | Internal error handled generically                 |

Controllers map `AppError` instances to their status codes and return a generic
500 for unknown errors. Authentication middleware returns 401 before protected
route handlers run.

Duplicate registration is protected twice: the service checks existing email
before insertion, and database unique-constraint failures are mapped back to a
409 conflict to handle races.

## OpenAPI Documentation

OpenAPI annotations live alongside controllers and DTOs. `swagger-jsdoc`
generates the OpenAPI 3.0 spec from both source files and compiled `dist` files,
so documentation works in development and after `yarn build`.

The app serves:

- Swagger UI: `/docs`
- Raw JSON spec: `/openapi.json`

Tests verify the docs endpoint and that expected user paths are present.

## Docker And Local Development

Docker support includes:

- `Dockerfile` based on Node 20 Alpine.
- Separate install/build stages.
- Production dependency install in the final stage.
- `docker-compose.yml` with Postgres and app services.
- Postgres healthcheck before app startup.
- Compose-specific database variables (`POSTGRES_DB`, `POSTGRES_USER`,
  `POSTGRES_PASSWORD`) to avoid conflicts with SQLite-style local `.env` files.

The app service defaults `DATABASE_SYNCHRONIZE=false`, so migrations run by
default in Compose. Developers may opt into synchronization by setting
`DATABASE_SYNCHRONIZE=true`.

## Testing And Verification

The suite covers unit, controller, middleware, repository, integration,
hardening, Swagger, bootstrap, TypeORM config, and Docker Compose config tests.
Important edge cases include:

- Password hashing format and malformed stored hashes.
- Duplicate registration pre-check and database race handling.
- Generic bad-credential responses.
- Access-token missing, malformed, expired, wrong-secret, wrong-shape, and
  wrong-algorithm handling.
- Refresh-token payload shape, `jti`, persistence, rotation, revocation, and
  same-second non-determinism.
- Protected route behavior before service handlers run.
- Profile update validation and unknown-field rejection.
- Request size/content-type hardening.
- OpenAPI endpoint generation.

Primary verification commands:

```bash
yarn verify
yarn eslint . --ext .ts --max-warnings=0
docker compose config
DOCKER_BUILDKIT=1 docker build --progress=plain -t case-study-architecture-audit .
```

`yarn verify` runs format checking, ESLint, TypeScript build, and Jest coverage.

## Known Tradeoffs

- Rate limiting uses the default in-memory store. A horizontally scaled
  deployment should use a shared store.
- Password reset token delivery is development-only. Production should bind a
  real email/SMS delivery implementation.
- The current migration is an initial schema migration. Future schema changes
  should be added as new migrations rather than editing the initial migration
  after deployment.
- SSM fallback uses fixed parameter names from the boilerplate environment. A
  production service may want environment-specific parameter prefixes.
