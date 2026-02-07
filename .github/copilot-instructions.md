# Copilot Instructions — User Authentication Service

## Architecture Overview

Express.js microservice using **Inversify DI** (`inversify-express-utils`) with PostgreSQL/TypeORM. Follows a strict layered architecture:

```
Controller → Service (interface) → Repository (interface) → TypeORM Entity
```

All dependencies are injected via Inversify. The DI container is configured in `inversify.config.ts` (project root, not in `src/`). Binding tokens live in `src/lib/types.ts` as `TYPES` symbols.

## Key Conventions

### Adding a New Domain Feature

1. **Entity** — TypeORM entity in `src/entities/` with `snake_case` DB columns mapped to `camelCase` properties. Use UUID primary keys.
2. **DTO** — Validation class in `src/dto/` using `class-validator` decorators. Always add to `src/dto/index.ts` barrel.
3. **Repository** — Define an `interface` + `@injectable()` impl class in `src/repositories/`. Inject `DataSource` via `@inject(TYPES.DB)`.
4. **Service** — Define an `interface` + `@injectable()` impl class in `src/services/`. Inject repos/services via `TYPES` symbols.
5. **Controller** — Extend `BaseController` in `src/controllers/`, use `@controller('/path')` decorator. Protect routes with `authMiddleware` passed to HTTP decorators (e.g., `@httpGet('/profile', authMiddleware)`).
6. **Wire DI** — Add a `TYPES` symbol in `src/lib/types.ts`, bind interface→impl in `inversify.config.ts`.
7. **Barrel exports** — Every directory has an `index.ts` re-exporting all public symbols. Always update it.

### Interface-First Pattern

Services and repositories always have a **separate interface** and `*Impl` class (e.g., `UserService` interface / `UserServiceImpl` class). Inversify binds to the interface symbol. Controllers depend on the interface, never the impl.

### Error Handling in Controllers

Controllers use try/catch directly — there is no global error handler middleware. Error responses must be security-aware:
- Login failures → always return generic `"Invalid credentials"` (prevent user enumeration)
- Duplicate registration → return `"Registration failed"` (prevent email enumeration)
- Expose validation messages only when they contain `"must"` or `"Invalid"`

### Authentication

JWT auth uses `HS256` with `issuer: 'case-study-auth'` / `audience: 'case-study-api'`. The middleware at `src/middleware/auth.ts` attaches `userId` and `userEmail` to the request. Use the `AuthenticatedRequest` type for protected route handlers.

### Validation

Input validation uses `class-validator` + `class-transformer`. In service methods, convert with `plainToClass(DtoClass, data)`, then call `validate()` and throw on errors. Validation happens in the service layer, not controllers.

## Developer Workflow

```bash
make init          # First-time setup: .env, deps, Playwright browsers, Postgres, build
make dev           # Dev server with hot-reload (concurrently: tsc -w + nodemon)
make test          # Playwright smoke tests (requires running server on :9002)
yarn build         # One-shot TypeScript build (output: dist/)
```

- **Database**: PostgreSQL runs via Docker Compose on port **5433** (mapped to container 5432). `TypeORM.synchronize` auto-creates schema in dev.
- **Port**: API runs on **9002** at path prefix `/api`.
- **Tests**: Playwright API tests in `test-ui/smoke.spec.ts` — not unit tests. They hit the live server. Start the server before running `npm run test`.
- **Swagger**: Available at `http://localhost:9002/api/docs` (dev only). Spec is hand-written in `src/swagger.ts`.

## Environment Variables

All config comes from `.env` (12-factor). Required: `JWT_SECRET`, `DATABASE_HOST`, `DATABASE_NAME`. See `env.example` for the full set. The app exits immediately if required vars are missing.

## Scaffolding Templates (Commented Out)

`src/controllers/example-controller.ts`, `src/services/example-service.ts`, and `src/events/handlers/example-event-handler.ts` contain commented-out code showing patterns for event-bus integration (`@marta/eventbus`). These are reference templates, not active code.
