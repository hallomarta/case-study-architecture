# Design Documentation

This document outlines the architectural decisions, security measures, and implementation choices made for the User Authentication Service.

## Architecture Overview

```
src/
├── config/          # Application configuration (env validation, Swagger)
├── controllers/     # HTTP request handlers with OpenAPI docs
├── entities/        # TypeORM entities (User, RefreshToken, AuditLog)
├── events/          # Event handlers (audit logging)
├── lib/             # Shared utilities (errors, logger, types)
├── middleware/      # Express middleware (auth, error handling)
├── migrations/      # TypeORM database migrations
├── repositories/    # Data access layer
├── schemas/         # Zod validation schemas
├── services/        # Business logic layer (includes EventBus)
└── templates/       # Email templates (HTML and plain text)
```

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                      CLIENT                                             │
└─────────────────────────────────────────┬───────────────────────────────────────────────┘
                                          │ HTTP Request
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                 TRAEFIK (Reverse Proxy)                                 │
│                            api.localhost → localhost:9000                               │
└─────────────────────────────────────────┬───────────────────────────────────────────────┘
                                          │
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                EXPRESS SERVER (index.ts)                                │
│  ┌─────────────────────────────────────────────────────────────────────────────────┐   │
│  │                         GLOBAL MIDDLEWARE (index.ts)                            │   │
│  │  ┌─────────┐  ┌──────┐  ┌───────────────────┐                                   │   │
│  │  │ Helmet  │→ │ CORS │→ │ GlobalErrorFilter │                                   │   │
│  │  │(security)│  │      │  │ (catch all errs)  │                                   │   │
│  │  └─────────┘  └──────┘  └───────────────────┘                                   │   │
│  └─────────────────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────┬───────────────────────────────────────────────┘
                                          │
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                          INVERSIFY HTTP ADAPTER (/v1 routes)                            │
│                                                                                         │
│  ┌────────────────────────────────────────────────────────────────────────────────────┐ │
│  │                              CONTROLLERS                                           │ │
│  │  ┌─────────────────────┐        ┌────────────────────────────────────────────────┐ │ │
│  │  │ HealthCheckController│        │              UserController                    │ │ │
│  │  │  GET /health-check  │        │  @AuthRateLimiter: register, login,            │ │ │
│  │  └─────────────────────┘        │                    forgot-password, reset-pwd  │ │ │
│  │                                 │  @AuthMiddleware:  profile, change-password,   │ │ │
│  │                                 │                    logout-all, audit-logs      │ │ │
│  │                                 │  Public:           refresh                     │ │ │
│  │                                 └────────────────────────────────────────────────┘ │ │
│  └────────────────────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────┬───────────────────────────────────────────────┘
                                          │ Zod Validation
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                             INVERSIFY DI CONTAINER                                      │
│                                                                                         │
│  ┌─────────────────────────────────────────────────────────────────────────────────┐   │
│  │                                SERVICES                                          │   │
│  │  ┌──────────────────┐  ┌─────────────────────┐  ┌────────────────────────────┐  │   │
│  │  │   UserService    │  │PasswordManagerService│  │      EmailService         │  │   │
│  │  │                  │  │                     │  │                            │  │   │
│  │  │ • register()     │  │ • hashPassword()    │  │ • sendPasswordResetEmail() │  │   │
│  │  │ • login()        │  │ • verifyPassword()  │  │                            │  │   │
│  │  │ • logout()       │  │                     │  │         ┌────────────┐     │  │   │
│  │  │ • refreshTokens()│  └─────────────────────┘  │         │  Mailhog   │     │  │   │
│  │  │ • forgotPassword()│                          │         │ (SMTP:1025)│     │  │   │
│  │  │ • resetPassword() │                          │         └────────────┘     │  │   │
│  │  │ • changePassword()│                          └────────────────────────────┘  │   │
│  │  └────────┬─────────┘                                                           │   │
│  └───────────┼──────────────────────────────────────────────────────────────────────┘   │
│              │                                                                          │
│              │ emit()                                                                   │
│              ▼                                                                          │
│  ┌─────────────────────────────────────────────────────────────────────────────────┐   │
│  │                               EVENT BUS                                          │   │
│  │                         (Node.js EventEmitter)                                   │   │
│  │                                                                                  │   │
│  │  Events: user.registered | user.login.success | user.login.failed               │   │
│  │          user.logout | user.password.reset.requested | user.password.reset.completed│
│  └───────────────────────────────────────┬──────────────────────────────────────────┘   │
│                                          │ on('auth.*')                                 │
│                                          ▼                                              │
│  ┌─────────────────────────────────────────────────────────────────────────────────┐   │
│  │                          AUDIT EVENT HANDLER                                     │   │
│  │  ┌─────────────────────────────┐  ┌─────────────────────────────────────────┐   │   │
│  │  │     Pino Logger             │  │      AuditLogRepository                 │   │   │
│  │  │  (immediate, structured)    │  │    (async, fire-and-forget)             │   │   │
│  │  └─────────────────────────────┘  └─────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                         │
│  ┌─────────────────────────────────────────────────────────────────────────────────┐   │
│  │                              REPOSITORIES                                        │   │
│  │  ┌────────────────┐ ┌──────────────────────┐ ┌──────────────────────────────┐   │   │
│  │  │ UserRepository │ │RefreshTokenRepository│ │PasswordResetTokenRepository  │   │   │
│  │  │                │ │                      │ │                              │   │   │
│  │  │ • findByEmail()│ │ • create()           │ │ • create()                   │   │   │
│  │  │ • findById()   │ │ • findByToken()      │ │ • findByToken()              │   │   │
│  │  │ • create()     │ │ • revokeByToken()    │ │ • markAsUsed()               │   │   │
│  │  │ • update()     │ │ • revokeAllForUser() │ │                              │   │   │
│  │  └────────────────┘ └──────────────────────┘ └──────────────────────────────┘   │   │
│  │                                                                                  │   │
│  │  ┌─────────────────────┐                                                        │   │
│  │  │ AuditLogRepository  │  ← Stores all authentication events                    │   │
│  │  └─────────────────────┘                                                        │   │
│  └─────────────────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────┬───────────────────────────────────────────────┘
                                          │ TypeORM
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              POSTGRESQL DATABASE                                        │
│                                                                                         │
│  ┌──────────────┐  ┌──────────────────┐  ┌────────────────────────┐  ┌──────────────┐  │
│  │    users     │  │  refresh_tokens  │  │ password_reset_tokens  │  │  audit_logs  │  │
│  │              │  │                  │  │                        │  │              │  │
│  │ id (PK)      │◄─┤ userId (FK)      │  │ userId (FK)            ├─►│ userId (FK)  │  │
│  │ email        │  │ token (hashed)   │  │ token (hashed)         │  │ eventType    │  │
│  │ password     │  │ expiresAt        │  │ expiresAt              │  │ email        │  │
│  │ firstName    │  │ revoked          │  │ used                   │  │ ipAddress    │  │
│  │ lastName     │  │ createdAt        │  │ createdAt              │  │ metadata     │  │
│  │ lastLoginAt  │  │                  │  │                        │  │ createdAt    │  │
│  │ createdAt    │  │ ON DELETE CASCADE│  │ ON DELETE CASCADE      │  │ ON DELETE    │  │
│  │ updatedAt    │  │                  │  │                        │  │ SET NULL     │  │
│  └──────────────┘  └──────────────────┘  └────────────────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

### Request Flow Example (Login)

```
1. Client POST /v1/users/login → Express Server
2. Helmet/CORS middleware execute (global)
3. Inversify routes to UserController.login()
4. @ApplyMiddleware(AuthRateLimiter) executes first
4. Controller validates request with Zod schema
5. Controller calls UserService.login()
6. UserService calls UserRepository.findByEmail()
7. UserService calls PasswordManagerService.verifyPassword()
8. UserService calls RefreshTokenRepository.create()
9. UserService emits 'user.login.success' event
10. EventBus notifies AuditEventHandler
11. AuditEventHandler logs to Pino + persists to audit_logs
12. Response returned: { user, accessToken, refreshToken }
```

### Design Principles

1. **Clean Architecture** - Clear separation between controllers, services, and repositories
2. **Dependency Injection** - Inversify container for loose coupling and testability
3. **Single Responsibility** - Each class/module has one clear purpose
4. **Repository Pattern** - Data access abstracted behind interfaces, using TypeORM's `merge()` for dynamic updates
5. **Event-Driven Architecture** - Decoupled audit logging via EventBus pub/sub
6. **Fail-Fast Configuration** - Environment validated at startup, not at runtime

## Tooling & Configuration Updates

### Node.js 24

Upgraded from the original Node.js 18 to **Node.js 24** for:

- Latest JavaScript features and performance improvements
- Native TypeScript-related improvements
- Better ESM support

### TypeScript Configuration

Updated `tsconfig.json` for modern Node.js compatibility:

```json
{
    "target": "ES2024",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2024"],
    "downlevelIteration": true
}
```

**Rationale**: 
- The `Bundler` module resolution is recommended for modern TypeScript projects with bundlers or modern Node.js, providing better compatibility with ESM/CJS interop.
- `downlevelIteration` enables iteration over `Set`, `Map`, and other iterables, ensuring IDE TypeScript language servers correctly recognize iterable support.

### Biome (Replacing ESLint + Prettier)

Migrated from ESLint and Prettier to **Biome** for linting and formatting.

**Rationale**:

- Single tool for both linting and formatting
- Significantly faster (written in Rust)
- Simpler configuration
- Built-in import organization
- Compatible with Inversify decorators via `unsafeParameterDecoratorsEnabled`

### Inversify HTTP Framework

Upgraded from `inversify-express-utils` to the newer `@inversifyjs/http-core` and `@inversifyjs/http-express`.

**Rationale**:

- Active maintenance and updates
- Better TypeScript support
- Cleaner decorator API
- Improved middleware handling

### Route-Level Middleware with Decorators

Middleware is applied at the route level using `@ApplyMiddleware` decorators instead of registering per-route in `index.ts`. This approach is self-documenting and reduces boilerplate.

**Available Middleware**:

| Symbol | Class | Purpose |
|--------|-------|---------|
| `TYPES.AuthMiddleware` | `AuthMiddleware` | JWT verification for protected routes |
| `TYPES.AuthRateLimiter` | `AuthRateLimiter` | Rate limiting (5 req/15 min) for auth endpoints |

**Usage**:

```typescript
import { ApplyMiddleware, Controller, Get, Post } from '@inversifyjs/http-core';
import { TYPES } from '../lib/types';

@Controller('/v1/users')
export class UserController {
    // Rate-limited endpoint (brute force protection)
    @ApplyMiddleware(TYPES.AuthRateLimiter)
    @Post('/login')
    async login() { ... }

    // Protected endpoint (requires valid JWT)
    @ApplyMiddleware(TYPES.AuthMiddleware)
    @Get('/profile')
    async getProfile() { ... }
}
```

**Benefits**:

- Middleware declared where it's used (self-documenting)
- New routes just need the decorator - no changes to `index.ts`
- Type-safe via DI container symbols
- Testable in isolation

### Centralized Configuration with Zod

All environment variables are validated at startup using a centralized Zod schema in `src/config/env.ts`.

**Features**:

- **Fail-fast validation**: App won't start if required env vars are missing or invalid
- **Type safety**: `env.PORT` is `number`, not `string | undefined`
- **Automatic coercion**: String env vars converted to appropriate types
- **Default values**: Sensible defaults for development
- **Production guards**: Prevents deploying with default secrets

```typescript
// Usage - typed access to config
import { env, isProduction } from './config';

const port = env.PORT;           // number
const secret = env.JWT_SECRET;   // string (min 32 chars enforced)
```

**Validated Environment Variables**:

| Variable | Type | Required | Default | Description |
|----------|------|----------|---------|-------------|
| `NODE_ENV` | enum | No | `development` | `development`, `production`, `test` |
| `PORT` | number | No | `9000` | Server port |
| `DATABASE_HOST` | string | No | `localhost` | PostgreSQL host |
| `DATABASE_PORT` | number | No | `5432` | PostgreSQL port |
| `DATABASE_NAME` | string | No | `case_study_db` | Database name |
| `DATABASE_USER` | string | No | `postgres` | Database user |
| `DATABASE_PASSWORD` | string | No | `your_password` | Database password |
| `JWT_SECRET` | string | **Yes** | - | Min 32 chars for security |
| `JWT_EXPIRES_IN` | number | No | `3600` | Access token TTL (seconds) |
| `JWT_REFRESH_EXPIRES_IN` | number | No | `604800` | Refresh token TTL (seconds) |
| `CORS_ORIGIN` | string | No | `*` | Allowed CORS origin |
| `SMTP_HOST` | string | No | `localhost` | SMTP server host |
| `SMTP_PORT` | number | No | `1025` | SMTP server port |
| `SMTP_FROM` | string | No | `noreply@example.com` | Sender email |
| `APP_URL` | string | No | `http://localhost:9000` | App URL for email links |
| `RATE_LIMIT_WINDOW_MS` | number | No | `900000` | Rate limit window (15 min) |
| `RATE_LIMIT_MAX_REQUESTS` | number | No | `5` | Max requests per window |
| `LOG_LEVEL` | enum | No | `info` | Pino log level |

### External Email Templates

Email templates are externalized to `src/templates/emails/` for maintainability:

```
src/templates/emails/
├── password-reset.html    # HTML email template
└── password-reset.txt     # Plain text fallback
```

Templates use `{{variable}}` placeholders that are replaced at runtime:

```html
<a href="{{resetUrl}}">Reset Password</a>
```

**Benefits**:
- Templates can be edited without touching code
- HTML and plain text versions for email clients
- Templates are cached at startup for performance

## Security Implementation

### Password Hashing

- **Algorithm**: Node.js native `scrypt` (memory-hard, resistant to GPU attacks)
- **Salt**: 16 bytes of cryptographically random data per password
- **Key Length**: 64 bytes
- **Storage Format**: `hash.salt` (base64 encoded)

```typescript
// Password is never stored in plain text
const salt = randomBytes(16).toString('hex');
const hash = await scrypt(password, salt, 64);
return `${hash.toString('hex')}.${salt}`;
```

### JWT Authentication

- **Access Token**: Short-lived (1 hour default), contains minimal claims
- **Refresh Token**: Long-lived (7 days), stored hashed in database, single-use
- **Token Rotation**: Old refresh tokens are revoked on use
- **Claims**: Only `userId` and `email` (no sensitive data)
- **Secret**: Minimum 32 characters enforced at startup via Zod validation

### Security Headers & Protection

- **Helmet**: Security headers (CSP, X-Frame-Options, etc.)
- **CORS**: Configurable origin restriction
- **Rate Limiting**: 5 attempts per 15 minutes on auth endpoints
- **Input Validation**: Zod schemas validate all request bodies

### Password Requirements

- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number

## Key Design Decisions

### 1. Zod over class-validator

**Choice**: Zod for request validation instead of class-validator.

**Rationale**:

- TypeScript-first with excellent type inference
- Functional approach (no decorators on DTOs)
- Schemas can be composed and reused
- Better error messages out of the box

### 2. Centralized Error Handling

**Choice**: Custom `HttpError` hierarchy with global error handler.

**Rationale**:

- Controllers throw exceptions instead of returning error responses
- Single place for error formatting and logging
- Consistent error response format across all endpoints
- Domain-specific errors (EmailAlreadyExistsError, InvalidCredentialsError)

```typescript
// Controllers simply throw
throw new ValidationError(zodError);
throw new EmailAlreadyExistsError();

// Global handler catches and formats
if (err instanceof ValidationError) {
    res.status(err.statusCode).json({ errors: err.errors });
}
```

### 3. Refresh Token Strategy

**Choice**: Database-stored refresh tokens with rotation, hashed before storage.

**Rationale**:

- Tokens are hashed (SHA-256) before storage - leaked database doesn't expose usable tokens
- Tokens can be revoked (logout, security breach)
- Single-use prevents token replay attacks
- Support for "logout from all devices"
- Stateful but more secure than stateless alternatives

### 4. Structured Logging with Pino

**Choice**: Pino logger instead of console.log.

**Rationale**:

- JSON output in production (machine-parseable)
- Pretty output in development (human-readable)
- Silent in tests (no noise)
- Structured context (userId, error details)

### 5. TypeORM Migrations

**Choice**: Manual migrations instead of `synchronize: true`.

**Rationale**:

- Safe for production deployments
- Version-controlled schema changes
- Reversible migrations
- Explicit control over database structure

## API Design

### API Versioning

All endpoints are versioned under `/v1` to enable future API evolution without breaking existing clients.

**Base URL:** `http://localhost:9000/v1`

### Authentication Flow

```
1. Register: POST /v1/users/register
   → Returns user (without password)

2. Login: POST /v1/users/login
   → Returns { user, accessToken, refreshToken }
   → Updates lastLoginAt timestamp

3. Access Protected Route: GET /v1/users/profile
   → Header: Authorization: Bearer <accessToken>

4. Refresh Tokens: POST /v1/users/refresh
   → Body: { refreshToken }
   → Returns new { user, accessToken, refreshToken }

5. Logout: POST /v1/users/logout
   → Revokes single refresh token

6. Logout All: POST /v1/users/logout-all (protected)
   → Revokes all refresh tokens for user
```

### Password Management Flow

```
1. Forgot Password: POST /v1/users/forgot-password
   → Always returns success (prevents email enumeration)
   → Sends email with reset link

2. Reset Password: POST /v1/users/reset-password
   → Validates token, updates password

3. Change Password: PUT /v1/users/change-password (protected)
   → Requires current password
   → Revokes all refresh tokens
```

### User Entity

The User entity tracks the following fields:

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Auto-generated unique identifier |
| `email` | string | Unique email address |
| `password` | string | Hashed password (never returned in responses) |
| `firstName` | string | User's first name |
| `lastName` | string | User's last name |
| `lastLoginAt` | timestamp | Last successful login timestamp (null until first login) |
| `createdAt` | timestamp | Account creation timestamp |
| `updatedAt` | timestamp | Last profile update timestamp |

The `lastLoginAt` field is automatically updated on each successful authentication via the login endpoint.

### Token Entities

**RefreshToken** - Stores refresh tokens for JWT rotation:

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Auto-generated unique identifier |
| `token` | string | Hashed token value |
| `userId` | UUID | Foreign key to users (CASCADE delete) |
| `expiresAt` | timestamp | Token expiration time |
| `revoked` | boolean | Whether token has been revoked |
| `createdAt` | timestamp | Token creation timestamp |

**PasswordResetToken** - Stores password reset tokens:

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Auto-generated unique identifier |
| `token` | string | Hashed token value |
| `userId` | UUID | Foreign key to users (CASCADE delete) |
| `expiresAt` | timestamp | Token expiration time (1 hour) |
| `used` | boolean | Whether token has been used |
| `createdAt` | timestamp | Token creation timestamp |

Both token tables have foreign key constraints with `ON DELETE CASCADE`, meaning when a user is deleted, all their associated tokens are automatically removed.

### Complete Endpoint Reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/v1/health-check` | No | Health check |
| POST | `/v1/users/register` | No | Register new user |
| POST | `/v1/users/login` | No | Login and get tokens |
| POST | `/v1/users/refresh` | No | Refresh access token |
| POST | `/v1/users/logout` | No | Logout (revoke refresh token) |
| POST | `/v1/users/logout-all` | Yes | Logout from all devices |
| GET | `/v1/users/profile` | Yes | Get user profile |
| PUT | `/v1/users/profile` | Yes | Update user profile |
| GET | `/v1/users/audit-logs` | Yes | Get user's audit history |
| POST | `/v1/users/forgot-password` | No | Request password reset |
| POST | `/v1/users/reset-password` | No | Reset password with token |
| PUT | `/v1/users/change-password` | Yes | Change password |

## Testing Strategy

### Unit Tests

- Services tested with mocked repositories
- Password manager tested with real crypto
- Auth middleware tested with mock JWT

### Integration Tests

- Full request/response cycle with supertest
- Real password hashing, mocked database
- Auth flow tested end-to-end

### Security Tests

- Password never in plain text
- Unique salts per password
- JWT contains no sensitive data
- Token expiration verified

## Development Environment

### Docker Compose Stack

- **PostgreSQL**: Database
- **Node.js App**: Hot-reloading with tsx
- **pgAdmin**: Database management UI
- **Traefik**: Reverse proxy with hostname routing
- **Mailhog**: Email testing (captures all outgoing emails)

### Available Commands

```bash
yarn docker:up          # Start all services (migrations run automatically)
yarn docker:down        # Stop all services
yarn docker:reset       # Stop and remove volumes (fresh database)
yarn docker:logs        # View app container logs
yarn test:coverage      # Run tests with coverage
yarn lint:fix           # Fix linting issues
```

### Accessing Services

| Service | Direct URL | Traefik URL |
|---------|------------|-------------|
| API | http://localhost:9000/v1 | http://api.localhost/v1 |
| Swagger UI | http://localhost:9000/docs | http://api.localhost/docs |
| Swagger JSON | http://localhost:9000/docs.json | http://api.localhost/docs.json |
| pgAdmin | http://localhost:5050 | http://pgadmin.localhost |
| Mailhog (Email UI) | http://localhost:8025 | http://mail.localhost |
| Traefik Dashboard | http://localhost:8280 | - |

## Event-Driven Audit Logging

The system implements an event-driven audit logging architecture that captures authentication events for security monitoring and compliance.

### Architecture

```
┌─────────────────┐     emit      ┌─────────────┐
│   UserService   │ ───────────▶  │   EventBus  │
└─────────────────┘               └──────┬──────┘
                                         │
                          ┌──────────────┼──────────────┐
                          ▼                             ▼
                  ┌───────────────┐            ┌───────────────┐
                  │ Pino Logger   │            │  AuditLog DB  │
                  │ (immediate)   │            │  (persistent) │
                  └───────────────┘            └───────────────┘
```

### Events Captured

| Event | Description | Metadata |
|-------|-------------|----------|
| `user.registered` | New user registration | firstName, lastName |
| `user.login.success` | Successful login | - |
| `user.login.failed` | Failed login attempt | reason (user_not_found, invalid_password) |
| `user.logout` | User logout | - |
| `user.password.reset.requested` | Password reset email sent | userExists (for non-existent emails) |
| `user.password.reset.completed` | Password successfully reset | - |

### Event Payload

Each event includes:

```typescript
{
  eventType: string;      // e.g., 'user.login.success'
  userId?: string;        // UUID (null for failed logins with unknown email)
  email: string;          // Email address involved
  ipAddress?: string;     // Client IP address
  userAgent?: string;     // Client user agent
  timestamp: Date;        // Event timestamp
  metadata?: object;      // Additional context
}
```

### AuditLog Entity

Events are persisted to the `audit_logs` table:

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Auto-generated unique identifier |
| `eventType` | string | Event type (indexed) |
| `userId` | UUID | Foreign key to users (indexed, SET NULL on delete) |
| `email` | string | Email address (indexed) |
| `ipAddress` | string | Client IP address |
| `userAgent` | string | Client user agent |
| `metadata` | JSONB | Additional event data |
| `createdAt` | timestamp | Event timestamp (indexed) |

The `userId` column has a foreign key constraint to `users(id)` with `ON DELETE SET NULL`, preserving audit history even when users are deleted.

### User Audit Logs Endpoint

Users can view their own audit history via `GET /v1/users/audit-logs`:

```bash
curl -H "Authorization: Bearer <token>" \
  http://localhost:9000/v1/users/audit-logs?limit=10
```

**Query Parameters:**
- `limit` (optional): Number of records to return (1-100, default 50)

**Response:**
```json
[
  {
    "id": "uuid",
    "eventType": "user.login.success",
    "ipAddress": "192.168.1.1",
    "userAgent": "Mozilla/5.0...",
    "createdAt": "2026-01-23T12:00:00.000Z"
  }
]
```

Note: The endpoint only returns safe fields (no email or metadata) since users already know their own email.

### Querying Audit Logs (Database)

For administrative purposes, audit logs can be queried directly from the database:

```bash
# View recent audit events
docker exec marta-case-study-db-1 psql -U postgres -d case_study_db \
  -c "SELECT \"eventType\", email, \"ipAddress\", \"createdAt\" FROM audit_logs ORDER BY \"createdAt\" DESC LIMIT 10;"

# View failed login attempts
docker exec marta-case-study-db-1 psql -U postgres -d case_study_db \
  -c "SELECT * FROM audit_logs WHERE \"eventType\" = 'user.login.failed' ORDER BY \"createdAt\" DESC;"

# View audit logs for a specific user
docker exec marta-case-study-db-1 psql -U postgres -d case_study_db \
  -c "SELECT \"eventType\", \"ipAddress\", \"createdAt\" FROM audit_logs WHERE email = 'user@example.com' ORDER BY \"createdAt\" DESC;"
```

## Future Improvements

If this were a production system, I would add:

1. **Account Lockout**: Lock account after N failed attempts
2. **Password History**: Prevent reuse of recent passwords
3. **2FA Support**: TOTP or SMS verification
4. **Session Management UI**: Allow users to see/revoke active sessions

## Email Testing with Mailhog

Mailhog captures all outgoing emails in development, allowing you to test email functionality without a real mail server.

### Accessing Mailhog

- **Web UI**: http://localhost:8025 or http://mail.localhost
- **SMTP**: localhost:1025 (used by the app)
- **API**: http://localhost:8025/api/v2/messages

### Testing Password Reset Flow

1. **Request password reset**:
   ```bash
   curl -X POST http://localhost:9000/v1/users/forgot-password \
     -H "Content-Type: application/json" \
     -d '{"email":"user@example.com"}'
   ```

2. **View email in Mailhog UI**:
   - Open http://localhost:8025
   - Click on the "Password Reset Request" email
   - Copy the reset token from the link

3. **Or use the API to get the token**:
   ```bash
   # Get latest email
   curl -s http://localhost:8025/api/v2/messages | jq '.items[0]'
   
   # Extract token from email body
   curl -s http://localhost:8025/api/v2/messages | jq -r '.items[0].Content.Body'
   ```

4. **Reset the password**:
   ```bash
   curl -X POST http://localhost:9000/v1/users/reset-password \
     -H "Content-Type: application/json" \
     -d '{"token":"<token-from-email>","password":"NewPassword123"}'
   ```

### Mailhog API Reference

| Endpoint | Description |
|----------|-------------|
| `GET /api/v2/messages` | List all messages |
| `GET /api/v1/messages/{id}` | Get single message |
| `DELETE /api/v1/messages/{id}` | Delete a message |
| `DELETE /api/v1/messages` | Delete all messages |
