# Requirements Document

## Introduction

This document defines the requirements for a User Authentication Service built on an existing Node.js/TypeScript microservice boilerplate. The service exposes a REST API for user registration, login, profile retrieval, and profile updates. It uses PostgreSQL for persistence via TypeORM, Inversify for dependency injection, and JWT for stateless authentication. Passwords are stored as salted hashes using the scrypt algorithm. HTTP routing is handled by plain Express.js; Inversify is used solely for dependency injection and is not coupled to the Express router layer.

## Glossary

- **User Authentication Service**: The microservice being implemented in this case study.
- **JWT**: JSON Web Token — a signed, stateless token used to authenticate subsequent requests.
- **Authorization Header**: The HTTP request header carrying the bearer token in the format `Bearer <token>`.
- **PasswordManagerService**: The service responsible for hashing and comparing passwords using scrypt.
- **UserRepository**: The data-access layer component responsible for all database operations on the User entity.
- **UserService**: The business-logic layer component that orchestrates registration, authentication, and profile management.
- **UserController**: The HTTP layer component that maps incoming Express requests to UserService operations. It is instantiated by pulling resolved dependencies from the DI container and registering routes on an Express Router.
- **User Entity**: The TypeORM-mapped database record representing a registered user.
- **DI Container**: The Inversify dependency-injection container that wires all components together. It is used only for service and repository injection, not for HTTP routing.
- **Express Router**: The native Express.js `Router` used to define and mount HTTP routes independently of the DI container.
- **scrypt**: A memory-hard key-derivation function used for secure password hashing.
- **Salt**: A random value prepended to a password before hashing to prevent rainbow-table attacks.
- **RegisterUserDto**: Data transfer object carrying the fields required to register a new user.
- **UpdateProfileDto**: Data transfer object carrying the fields allowed when updating a user profile.

---

## Requirements

### Requirement 1 — User Entity

**User Story:** As a developer, I want a fully defined User entity, so that user data is persisted correctly in the database.

#### Acceptance Criteria

1. THE User Authentication Service SHALL define a `User` entity with the fields `id` (UUID, auto-generated), `email` (string, unique, non-nullable), `password` (string, non-nullable), `firstName` (string, non-nullable), `lastName` (string, non-nullable), `createdAt` (timestamp, auto-set on insert), and `updatedAt` (timestamp, auto-set on update).
2. WHEN a new `User` record is inserted, THE User Authentication Service SHALL automatically generate a UUID for the `id` field without requiring caller input.
3. WHEN a `User` record is inserted or updated, THE User Authentication Service SHALL automatically set `createdAt` on insert and `updatedAt` on every save without requiring caller input.
4. IF a caller attempts to insert a `User` record with an `email` value that already exists in the database, THEN THE User Authentication Service SHALL reject the operation with a unique-constraint violation.

---

### Requirement 2 — Password Hashing

**User Story:** As a security-conscious developer, I want passwords hashed with a random salt using scrypt, so that stored credentials cannot be reversed or matched via rainbow tables.

#### Acceptance Criteria

1. WHEN `PasswordManagerService.toHash` is called with a plaintext password, THE User Authentication Service SHALL produce a string in the format `<hex-salt>.<hex-hash>` using a 32-byte random salt and a 64-byte scrypt-derived key.
2. WHEN `PasswordManagerService.compare` is called with a stored hash and a supplied plaintext password, THE User Authentication Service SHALL return `true` if the supplied password produces the same hash as the stored value, and `false` otherwise.
3. THE User Authentication Service SHALL use the Node.js built-in `crypto` module's `scrypt` function for all password hashing operations.

---

### Requirement 3 — User Registration

**User Story:** As a new user, I want to register with my email and password, so that I can access the service.

#### Acceptance Criteria

1. WHEN a `POST /users/register` request is received with a valid body containing `email`, `password`, `firstName`, and `lastName`, THE User Authentication Service SHALL create a new user record with the password stored as a scrypt hash and return HTTP 201 with the user profile (excluding the password field).
2. WHEN a `POST /users/register` request is received, THE User Authentication Service SHALL validate that `email` conforms to a standard email format before processing the request.
3. WHEN a `POST /users/register` request is received, THE User Authentication Service SHALL validate that `password` contains a minimum of 8 characters, at least one uppercase letter, at least one lowercase letter, and at least one numeric digit before processing the request.
4. IF a `POST /users/register` request contains an `email` that is already registered, THEN THE User Authentication Service SHALL return HTTP 409 with an error message indicating the email is already in use.
5. IF a `POST /users/register` request is missing any required field or contains an invalid field value, THEN THE User Authentication Service SHALL return HTTP 400 with a descriptive error message.

---

### Requirement 4 — User Authentication (Login)

**User Story:** As a registered user, I want to log in with my email and password, so that I receive a JWT token to access protected endpoints.

#### Acceptance Criteria

1. WHEN a `POST /users/login` request is received with a valid `email` and `password`, THE User Authentication Service SHALL verify the credentials and return HTTP 200 with a signed JWT token containing the user's `id` and `email` as claims.
2. WHEN generating a JWT token, THE User Authentication Service SHALL sign the token using the `JWT_SECRET` environment variable and set the expiry to the value of the `JWT_EXPIRES_IN` environment variable.
3. IF a `POST /users/login` request contains an unrecognised `email` or an incorrect `password`, THEN THE User Authentication Service SHALL return HTTP 401 with a generic error message that does not distinguish between the two failure modes.
4. IF a `POST /users/login` request is missing `email` or `password`, THEN THE User Authentication Service SHALL return HTTP 400 with a descriptive error message.

---

### Requirement 5 — Authentication Middleware

**User Story:** As a developer, I want a reusable JWT middleware, so that protected routes can verify caller identity without duplicating logic.

#### Acceptance Criteria

1. WHEN a request to a protected endpoint is received with a valid `Authorization: Bearer <token>` header, THE User Authentication Service SHALL decode the token, attach the user payload to the request context, and pass control to the next handler.
2. IF a request to a protected endpoint is received without an `Authorization` header or with a malformed token, THEN THE User Authentication Service SHALL return HTTP 401 with an error message before invoking the route handler.
3. IF a request to a protected endpoint is received with an expired JWT token, THEN THE User Authentication Service SHALL return HTTP 401 with an error message indicating the token has expired.

---

### Requirement 6 — User Profile Retrieval

**User Story:** As an authenticated user, I want to retrieve my profile, so that I can view my account information.

#### Acceptance Criteria

1. WHEN a `GET /users/profile` request is received with a valid JWT token, THE User Authentication Service SHALL return HTTP 200 with the authenticated user's `id`, `email`, `firstName`, `lastName`, `createdAt`, and `updatedAt` fields.
2. IF a `GET /users/profile` request is received with an invalid or missing JWT token, THEN THE User Authentication Service SHALL return HTTP 401 before executing the profile lookup.

---

### Requirement 7 — User Profile Update

**User Story:** As an authenticated user, I want to update my first and last name, so that my profile reflects current information.

#### Acceptance Criteria

1. WHEN a `PUT /users/profile` request is received with a valid JWT token and a body containing at least one of `firstName` or `lastName`, THE User Authentication Service SHALL update the corresponding fields and return HTTP 200 with the updated user profile (excluding the password field).
2. IF a `PUT /users/profile` request body contains neither `firstName` nor `lastName`, THEN THE User Authentication Service SHALL return HTTP 400 with a descriptive error message.
3. IF a `PUT /users/profile` request is received with an invalid or missing JWT token, THEN THE User Authentication Service SHALL return HTTP 401 before executing the update.

---

### Requirement 8 — Dependency Injection Wiring

**User Story:** As a developer, I want all components registered in the Inversify DI container and routes mounted on the Express app, so that the application starts correctly and dependencies are resolved automatically.

#### Acceptance Criteria

1. THE User Authentication Service SHALL register `PasswordManagerServiceImpl`, `UserServiceImpl`, and `UserRepositoryImpl` in the Inversify DI container using their corresponding interface symbols defined in `TYPES`.
2. THE User Authentication Service SHALL resolve `UserController` from the DI container and mount its Express Router on the application under the `/users` path prefix.
3. WHEN the application starts, THE User Authentication Service SHALL initialise the TypeORM `DataSource` using connection parameters from environment variables and bind the initialised `DataSource` instance to the DI container under `TYPES.DB`.
