# Requirements Document

## Introduction

This document defines the remaining requirements needed to bring the User Authentication Service into full alignment with `README.md` and the existing `specs/user-auth-service` intent.

The first user-auth spec implemented most of the auth slice. This completion spec focuses on the remaining acceptance gaps:

- The production API path must expose the README routes under `/users`.
- Endpoint tests must exercise the same app wiring used in production, including DI, TypeORM repository behavior, and route mounting.
- Profile updates must validate allowed fields more strictly.
- JWT implementation must either use the design-specified `jsonwebtoken` package or the design/spec must be updated consistently. For this completion spec, the implementation will use `jsonwebtoken` to reduce custom crypto surface area.

Bonus README items such as refresh tokens, rate limiting, password reset, Swagger, and Docker Compose are out of scope unless explicitly added in a later spec.

---

## Requirements

### Requirement 1 — Production Route Contract

**User Story:** As an API consumer, I want the service to expose the endpoints documented in the README, so that the delivered service matches the case-study contract.

#### Acceptance Criteria

1. THE User Authentication Service SHALL expose `POST /users/register` on the running production Express app.
2. THE User Authentication Service SHALL expose `POST /users/login` on the running production Express app.
3. THE User Authentication Service SHALL expose `GET /users/profile` on the running production Express app.
4. THE User Authentication Service SHALL expose `PUT /users/profile` on the running production Express app.
5. THE User Authentication Service SHALL NOT require `/partner-app/api` as a prefix for README-required user endpoints.

---

### Requirement 2 — App Construction for Testability

**User Story:** As a developer, I want the Express app construction separated from server startup, so that tests can exercise the real route wiring without opening a network listener.

#### Acceptance Criteria

1. THE User Authentication Service SHALL expose an app factory that accepts the dependencies needed to build the Express app.
2. WHEN the production entrypoint starts, THE User Authentication Service SHALL initialise the TypeORM `DataSource`, bind it to the DI container, construct the real user controller, mount the user router at `/users`, and then call `listen`.
3. WHEN tests build the app, THE User Authentication Service SHALL use the same route mounting path and controller wiring as production.
4. THE app factory SHALL not initialise the database or call `listen`; those responsibilities remain in the runtime entrypoint.

---

### Requirement 3 — Real Integration Coverage

**User Story:** As a maintainer, I want integration tests to verify the real repository, DI, database, and route wiring, so that passing tests prove the service works as delivered.

#### Acceptance Criteria

1. THE User Authentication Service SHALL include integration tests for all README user endpoints using Supertest against the app factory.
2. THE integration tests SHALL use a test `DataSource` with the real `UserRepositoryImpl`, `UserServiceImpl`, `PasswordManagerServiceImpl`, and `UserController`.
3. THE integration tests SHALL verify registration persists a user with a hashed password and does not return the password in the response.
4. THE integration tests SHALL verify duplicate registration returns HTTP 409.
5. THE integration tests SHALL verify invalid registration payloads return HTTP 400.
6. THE integration tests SHALL verify successful login returns a JWT token signed with `JWT_SECRET`.
7. THE integration tests SHALL verify unknown email and wrong password both return HTTP 401 with the same generic error message.
8. THE integration tests SHALL verify authenticated profile retrieval returns the persisted user's profile.
9. THE integration tests SHALL verify profile update persists changes and returns the updated profile.
10. THE integration tests SHALL verify protected endpoints return HTTP 401 before executing profile lookup/update when the JWT is missing, malformed, expired, or signed with the wrong secret.

---

### Requirement 4 — Profile Update Input Validation

**User Story:** As an authenticated user, I want profile updates to accept only valid profile fields, so that invalid data cannot be persisted.

#### Acceptance Criteria

1. WHEN a `PUT /users/profile` request body contains neither `firstName` nor `lastName`, THE User Authentication Service SHALL return HTTP 400.
2. WHEN a `PUT /users/profile` request body contains `firstName`, THE User Authentication Service SHALL require it to be a non-empty string.
3. WHEN a `PUT /users/profile` request body contains `lastName`, THE User Authentication Service SHALL require it to be a non-empty string.
4. IF `firstName` or `lastName` is present with a non-string or empty value, THEN THE User Authentication Service SHALL return HTTP 400 and SHALL NOT call the update operation.
5. THE User Authentication Service SHALL ignore or reject unknown profile update fields consistently. For this spec, unknown fields SHALL be ignored and SHALL NOT be persisted.

---

### Requirement 5 — JWT Library Alignment

**User Story:** As a developer, I want JWT handling to use a maintained library, so that signing and verification behavior is standard and less error-prone.

#### Acceptance Criteria

1. THE User Authentication Service SHALL use the `jsonwebtoken` package for JWT signing in `UserService`.
2. THE User Authentication Service SHALL use the `jsonwebtoken` package for JWT verification in `authMiddleware`.
3. WHEN login succeeds, THE JWT SHALL include `userId` and `email` claims.
4. WHEN login succeeds, THE JWT SHALL be signed with `JWT_SECRET`.
5. WHEN login succeeds, THE JWT expiry SHALL use `JWT_EXPIRES_IN`, falling back to a documented default if the environment variable is absent.
6. IF a protected endpoint receives an expired JWT, THEN THE middleware SHALL return HTTP 401 with `{ "error": "Token expired" }`.
7. IF a protected endpoint receives any other invalid JWT, THEN THE middleware SHALL return HTTP 401 with `{ "error": "Unauthorized" }`.

---

### Requirement 6 — Verification Commands

**User Story:** As a reviewer, I want the completion work to be verified with the repository's standard commands, so that the final state is easy to evaluate.

#### Acceptance Criteria

1. THE completion work SHALL pass `yarn build`.
2. THE completion work SHALL pass `yarn test --runInBand`.
3. THE completion work SHALL pass `yarn lint` with no errors.
4. THE service-level test coverage SHALL remain at or above the README minimum of 80%.
