# Design Document — User Authentication Service

## Overview

The User Authentication Service is a Node.js/TypeScript REST API that handles user registration, login, and profile management. It is built on the existing boilerplate which uses Express.js for HTTP, TypeORM for database access, and Inversify for dependency injection.

The key architectural decision is to **decouple Inversify from Express routing entirely**. `inversify-express-utils` is dropped. Instead, Inversify manages the object graph (services, repositories), and plain Express `Router` instances handle HTTP concerns. Controllers are plain classes that receive their dependencies via constructor injection and expose a `router` property.

---

## Architecture

```mermaid
flowchart TD
    Client -->|HTTP| ExpressApp
    ExpressApp -->|/users/*| UserRouter
    ExpressApp -->|/health-check| HealthRouter
    UserRouter -->|authMiddleware| AuthMiddleware
    UserRouter --> UserController
    UserController --> UserService
    UserService --> UserRepository
    UserService --> PasswordManagerService
    UserRepository -->|TypeORM DataSource| PostgreSQL
    InversifyContainer -.->|resolves| UserController
    InversifyContainer -.->|resolves| UserService
    InversifyContainer -.->|resolves| UserRepository
    InversifyContainer -.->|resolves| PasswordManagerService
```

### Layer responsibilities

| Layer          | File(s)                                    | Responsibility                                             |
| -------------- | ------------------------------------------ | ---------------------------------------------------------- |
| HTTP           | `src/controllers/user-controller.ts`       | Parse request, validate input, call service, send response |
| Middleware     | `src/middleware/auth-middleware.ts`        | Verify JWT, attach user payload to `res.locals`            |
| Business logic | `src/services/user-service.ts`             | Registration, authentication, profile ops                  |
| Security       | `src/services/password-manager-service.ts` | scrypt hash / compare                                      |
| Data access    | `src/repositories/user-repository.ts`      | TypeORM queries on the User entity                         |
| Entity         | `src/entities/user.ts`                     | TypeORM column definitions                                 |
| DI wiring      | `inversify.config.ts`                      | Bind all symbols; no route registration here               |
| Bootstrap      | `src/index.ts`                             | Init DB, build container, mount routers, start server      |

---

## Components and Interfaces

### TYPES symbol map (`src/lib/types.ts`)

```typescript
export const TYPES = {
  DB: Symbol.for('DB'),
  UserService: Symbol.for('UserService'),
  PasswordManagerService: Symbol.for('PasswordManagerService'),
  UserRepository: Symbol.for('UserRepository'),
};
```

### PasswordManagerService (`src/services/password-manager-service.ts`)

```typescript
export interface PasswordManagerService {
  toHash(password: string): Promise<string>;
  compare(storedPassword: string, suppliedPassword: string): Promise<boolean>;
}
```

Implementation uses Node's built-in `crypto.scrypt` (promisified). Hash format: `<hex-salt>.<hex-hash>` (32-byte salt, 64-byte key).

### UserRepository (`src/repositories/user-repository.ts`)

```typescript
export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  create(data: CreateUserDto): Promise<User>;
  update(id: string, data: UpdateUserDto): Promise<User>;
}
```

`UserRepositoryImpl` receives the `DataSource` via `@inject(TYPES.DB)` and uses a TypeORM `Repository<User>` internally.

### UserService (`src/services/user-service.ts`)

```typescript
export interface UserService {
  register(data: RegisterUserDto): Promise<UserProfileDto>;
  authenticate(email: string, password: string): Promise<{ token: string }>;
  getProfile(userId: string): Promise<UserProfileDto>;
  updateProfile(
    userId: string,
    data: UpdateProfileDto
  ): Promise<UserProfileDto>;
}
```

`UserServiceImpl` injects `UserRepository` and `PasswordManagerService`. JWT signing/verification lives here using the `jsonwebtoken` package.

### UserController (`src/controllers/user-controller.ts`)

Plain class — no Inversify decorators on the class itself. Constructor receives `UserService`. Exposes a `router: Router` property with four routes:

| Method | Path        | Auth required |
| ------ | ----------- | ------------- |
| POST   | `/register` | No            |
| POST   | `/login`    | No            |
| GET    | `/profile`  | Yes           |
| PUT    | `/profile`  | Yes           |

The controller is instantiated in `inversify.config.ts` (or `src/index.ts`) by pulling the resolved `UserService` from the container.

### Auth Middleware (`src/middleware/auth-middleware.ts`)

Standard Express `RequestHandler`. Reads `Authorization: Bearer <token>`, verifies with `JWT_SECRET`, and attaches the decoded payload to `res.locals.user`. Returns 401 on missing, malformed, or expired tokens.

---

## Data Models

### User Entity

```typescript
@Entity({ name: 'users' })
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  password: string; // stored as "<salt>.<hash>"

  @Column()
  firstName: string;

  @Column()
  lastName: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
```

### DTOs

```typescript
// Registration input
interface RegisterUserDto {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

// Profile update input
interface UpdateProfileDto {
  firstName?: string;
  lastName?: string;
}

// Safe outbound profile (no password)
interface UserProfileDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### JWT Payload

```typescript
interface JwtPayload {
  userId: string;
  email: string;
}
```

---

## Error Handling

All errors are caught at the controller level. The service layer throws typed errors; the controller maps them to HTTP status codes.

| Scenario                         | HTTP status | Message strategy                                                 |
| -------------------------------- | ----------- | ---------------------------------------------------------------- |
| Missing / invalid request fields | 400         | Descriptive field-level message                                  |
| Email already registered         | 409         | "Email already in use"                                           |
| Invalid credentials (login)      | 401         | Generic "Invalid credentials" (no hint about which field failed) |
| Missing / invalid JWT            | 401         | "Unauthorized"                                                   |
| Expired JWT                      | 401         | "Token expired"                                                  |
| User not found (profile)         | 404         | "User not found"                                                 |
| Unexpected server error          | 500         | "Internal server error" (no stack trace in response)             |

A small set of custom error classes (`BadRequestError`, `ConflictError`, `UnauthorizedError`, `NotFoundError`) will be defined in `src/lib/errors.ts` so the controller can `instanceof`-check and map cleanly.

---

## Input Validation

Validation is done inline in the controller (no external library required for the core scope) using a small helper:

- **email**: regex for standard email format
- **password**: min 8 chars, at least one uppercase, one lowercase, one digit
- **UpdateProfileDto**: at least one of `firstName` or `lastName` must be present

---

## TypeORM / Database Setup (`src/typeormconfig.ts`)

`getDataSource()` will be completed to read `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD` from `process.env` (falling back to SSM in production). It returns an initialised `DataSource` with the `User` entity registered and `synchronize: true` for development.

---

## DI Wiring (`inversify.config.ts`)

```
diContainer.bind<PasswordManagerService>(TYPES.PasswordManagerService).to(PasswordManagerServiceImpl)
diContainer.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl)
diContainer.bind<UserService>(TYPES.UserService).to(UserServiceImpl)
// TYPES.DB is bound at runtime in src/index.ts after DataSource.initialize()
```

`UserController` is **not** bound in the container — it is constructed directly in `src/index.ts` after the container is ready:

```typescript
const userService = diContainer.get<UserService>(TYPES.UserService);
const userController = new UserController(userService);
app.use('/partner-app/api/users', userController.router);
```

---

## Testing Strategy

- **Unit tests** — `UserService` and `PasswordManagerService` logic tested in isolation with mocked repository/service dependencies.
- **Integration tests** — Supertest against the full Express app with an in-memory SQLite DataSource (or a test Postgres DB) to cover the four user endpoints end-to-end.
- Test files live alongside source files as `*.test.ts` and are excluded from the production build via `tsconfig.json`.
