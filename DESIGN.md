# User Authentication Service - Design Decisions

This document outlines the architectural and design choices made during the implementation of the User Authentication Service for the Marta Senior Full Stack Engineer case study.

## 1. Architecture Overview

The service follows a **clean architecture pattern**, separating concerns into distinct layers:

- **Entities**: TypeORM entities representing database models (e.g., `User` entity).
- **Repositories**: Abstracted data access layer, responsible for database operations (`UserRepository`).
- **Services**: Business logic layer (`UserService`, `PasswordManagerService`).
- **Controllers**: HTTP layer using `inversify-express-utils` to handle API requests (`UserController`).
- **Middleware**: Authentication (`requireAuth`) and error handling (`errorHandler`).
- **Configuration**: Centralized database and JWT setup with environment variables.

This separation allows for **testability, maintainability, and adherence to SOLID principles**.

## 2. Dependency Injection

- Inversify was used for dependency injection.
- Interfaces are bound to concrete implementations in `bindings.ts`.
- Controllers receive services via constructor injection.

**Rationale**:

- Decouples components.
- Makes unit testing easier by allowing mocks.
- Aligns with the assignment boilerplate and promotes extensibility.

## 3. User Management

- **Registration**:

  - Accepts `email`, `password`, `firstName`, `lastName`.
  - Enforces unique emails.
  - Passwords are hashed with a random salt using `scrypt`.

- **Authentication**:

  - Validates credentials and returns a JWT.
  - JWT secret and expiration are environment-configured.

- **Profile Endpoints**:
  - `GET /users/profile` returns a user DTO **without the password**.
  - `PUT /users/profile` allows updating **only `firstName` and `lastName`**.

**Design Note**:

- DTOs control the public API shape and prevent leaking sensitive data.
- Input validation is enforced by explicit field selection and DTOs.

## 4. Token Refresh Mechanism

To improve user experience and security, a **token refresh mechanism** was implemented:

- Upon successful authentication, both an **access token** (short-lived JWT) and a **refresh token** (longer-lived, opaque token) are issued.
- Refresh tokens are securely stored in the database associated with the user.
- A dedicated endpoint (`/auth/refresh`) allows clients to exchange a valid refresh token for a new access token.
- Refresh tokens can be revoked upon logout or suspicious activity.

**Rationale**: Reduces the need for users to frequently re-authenticate while maintaining **short-lived access tokens** to limit exposure.

## 5. Rate Limiting

To protect authentication endpoints from brute force and denial-of-service attacks:

- Limits are applied **per IP address** on sensitive endpoints such as login and registration.
- The rate limiter uses an **in-memory store** with configurable thresholds (e.g., max 5 attempts per minute).
- Exceeding the limit results in a **429 Too Many Requests** response.

**Rationale**: Mitigates automated attacks and reduces server load during abuse scenarios.

## 6. Security Considerations

- **Password Hashing**:

  - `scrypt` with per-user random salt.
  - Timing-safe comparison to prevent timing attacks.

- **JWT**:

  - Signed with a secret from `.env`.
  - Short-lived tokens (`JWT_EXPIRES_IN`) reduce exposure.
  - Auth middleware verifies token and attaches `userId` to requests.

- **Edge Cases**:
  - Duplicate registration rejected.
  - Invalid login attempts rejected with proper error codes.
  - Unauthorized access returns **401**.

## 7. Testing Strategy

- **Unit Tests**:

  - Services (`UserService`, `PasswordManagerService`) tested in isolation.
  - Dependencies mocked for fast, deterministic tests.

- **Integration Tests**:

  - Controllers tested with **Supertest** against an actual test database.
  - Covers registration, login, profile retrieval, and update.

- **Database Management in Tests**:
  - Test DB truncated before each test to ensure a clean state.

**Coverage Goal**: ~80%+, including edge cases.

## 8. Error Handling

- Centralized `errorHandler` middleware.
- Custom error classes for predictable responses (`BaseError`, `BadRequestError`, `UnauthorizedError`).
- Internal server errors logged to console (disabled in `NODE_ENV=test`).

**Rationale**: Keeps controllers clean, provides consistent error responses, and facilitates debugging in development.

## 9. Design Trade-offs

- **Inversify DI**: Adds verbosity but aligns with assignment boilerplate and promotes extensibility.
- **No runtime schema validation library**: DTOs + explicit mapping are used to prevent unwanted updates; could add `class-validator` for extra protection.
- **Test DB cleanup**: handled manually with truncate queries rather than migrations; sufficient for assignment scope.

---

## 10. Notes on Implementation Constraints

During development, some suggested features — such as event-driven handling via the proposed event bus — could not be implemented due to external dependency limitations.

- The suggested packages were hosted in private GitHub repositories, referenced in `package.json` like so:

```json
"@marta/release-scripts": "git+ssh://git@github.com:hallomarta/release-scripts.git#master",
"@marta/eventbus": "git+ssh://git@github.com:hallomarta/eventbus.git#develop"
```

- These repositories require SSH access and GitHub permissions, which were not available.
- Attempts to add these packages caused `yarn install` to fail, preventing integration of the suggested event-handling logic.
- As a result, these features were **omitted**, and the implementation focuses on the core authentication, token refresh, and rate limiting functionality that could be reliably built and tested with publicly available dependencies.

This ensures the service remains fully functional, testable, and maintainable while adhering to the original requirements as closely as possible.

## Summary

This implementation focuses on **clean architecture, security, testability, and maintainability**, while meeting all core assignment requirements and providing room for future enhancements.
