# Design Decisions

## Overview

A user authentication API with:
- User registration with validation
- Login with JWT tokens
- Protected profile endpoints
- Password hashing with scrypt
- Clean layered architecture (Controller → Service → Repository → Entity)
- 39 tests with 88% coverage


## AI-Assistance

**Package Configuration & Setup:**
- Configuring TypeORM entities and relationships with PostgreSQL
- Setting up Inversify dependency injection container and bindings
- Configuring Jest test environment with TypeScript
- Integrating Swagger/OpenAPI with Express middleware

**Debugging & Problem Solving:**
- Resolving TypeScript type errors (extending Express.Request, entity relationships)
- Fixing ESLint issues (indentation rules, unused imports)
- Debugging test failures (database foreign key constraints, entity metadata errors)
- Troubleshooting TypeORM synchronization and migration issues

**Test Development:**
- Creating integration tests with Supertest and test database setup
- Identifying edge cases (expired tokens, revoked tokens, validation failures)

**Learning Unfamiliar Technologies:**
- Understanding TypeORM decorators and repository patterns
- Learning Inversify dependency injection syntax and best practices

**Architecture & Design Discussions:**
- Understanding refresh token implementation strategies
- Challenging JWT revocation approaches and their limitations


## Architecture Decisions

### Layered Architecture
**Decision:**
- Separated into Controller, Service, Repository, Entity layers
- Each layer has single responsibility
- Clear boundaries between layers

**Why:**
- Easy to test (mock at layer boundaries)
- Easy to change (swap database without touching business logic)
- Easy to maintain (know exactly where code lives)

**Trade-off:** More files and boilerplate, but scales better

---

### Dependency Injection (Inversify)
**Decision:**
- Used explicit DI with Inversify container
- Interface + Implementation pattern for all services/repositories
- Inject dependencies via constructor

**Why:**
- Makes testing trivial (inject mocks)
- Makes dependencies explicit (no hidden globals)
- Can swap implementations easily

**Trade-off:** More verbose than Rails-style automatic injection

---

### Repository Pattern
**Decision:**
- All database operations in repository layer
- Services don't know about TypeORM/PostgreSQL
- Repository converts DB errors to domain errors

**Why:**
- Database-agnostic business logic
- Easy to mock in tests
- Proper separation of concerns

**Trade-off:** Extra abstraction layer, but worth it for testability

---

### Custom Error Classes
**Decision:**
- Created ValidationError, ConflictError, AuthenticationError, NotFoundError
- Each has a statusCode property (400, 409, 401, 404)
- Single error handler in controller maps error type to HTTP code

**Why:**
- Type-safe error handling
- Consistent error responses
- Easy to add new error types

---

## Security Decisions

### Password Hashing
**Decision:**
- Used Node's built-in scrypt
- 64-byte random salt per password
- Async/non-blocking
- Store as `salt.hash` in single field

**Why:**
- Scrypt more resistant to hardware attacks than bcrypt
- Proper salt prevents rainbow table attacks

---

### JWT Authentication
**Decision:**
- Stateless JWT tokens
- 15-minute expiration
- HS256 signing algorithm
- Token contains only user ID

**Why:**
- Scalable (no session storage)
- Works across multiple servers
- Short expiry limits damage if stolen

---
### JWT Refresh Tokens
**Decision:**
- Refresh tokens in DB
- Revocable via api

**Why:**
- Faciliates Access token refresh and revocation

---

### Input Validation
**Decision:**
- Manual validation in service layer
- Clear error messages per rule
- Email format, password strength, name length checks

**Why:**
- Fast to implement
- Validation is business logic (belongs in services)
- Full control over messages

**Future:** Use class-validator for cleaner syntax and reusability

---

### Data Transfer Objects (DTOs)

**Decision:** Used explicit DTO interfaces for data transfer between layers

**Why:**
- **Type Safety:** Clear contracts between layers
- **Maintainability:** Single source of truth for data structures
- **Documentation:** Self-documenting code with named types
- **Reusability:** DTOs imported across controllers, services, repositories

---

### Secure Error Messages
**Decision:**
- Generic "Invalid email or password" for login failures
- Don't reveal if email exists

**Why:**
- Prevents account enumeration
- Doesn't leak user information

---

## Technical Decisions

### TypeScript
**Decision:**
- Strict mode enabled
- Avoided `any` except unavoidable cases
- Extended Express.Request interface for custom properties
- Explicit types for all DTOs

**Why:**
- Catch errors at compile time
- Better IDE support
- Self-documenting code

---

### Testing Strategy
**Decision:**
- Unit tests: Services with mocked dependencies (21 tests)
- Integration tests: HTTP endpoints with real DB (18 tests)
- Total: 39 tests, 88% coverage

**Why:**
- Unit tests are fast and test business logic
- Integration tests catch real end-to-end issues
- Exceeds 80% requirement

---

### Database Error Handling
**Decision:**
- Repository catches PostgreSQL errors
- Converts to domain errors (ConflictError, etc.)
- Controller never sees database-specific error codes

**Why:**
- Clean separation of concerns
- Database-agnostic
- Easier to swap databases

---

## Assumed In Scope

- User registration with email/password
- Login returning JWT token
- Protected profile routes (get, update)
- Password hashing
- JWT generation and verification
- Input validation
- Comprehensive tests
- API documentation
- Refresh tokens

## Assumed Out of Scope
- Email verification
- Password reset flow
- Rate limiting
- Social login (OAuth)
- User roles/permissions
- Account deletion
- Email notifications
- Multi-factor authentication

## Technology Choices

**Node.js + TypeScript**
- Type safety catches bugs early
- Modern async/await patterns
- Large ecosystem

**Express.js**
- Industry standard
- Lightweight
- Flexible middleware system

**PostgreSQL + TypeORM**
- ACID compliance for user data
- TypeORM provides type-safe queries
- Easy migrations

**Inversify**
- Explicit dependency injection
- Type-safe
- Good for large applications

**Jest + Supertest**
- Standard Node testing stack
- Great TypeScript support
- Easy to write and maintain

## What I'd Improve With More Time

**High Priority:**
- Refresh tokens (better UX, revocable)
- Rate limiting (prevent brute force)
- Email verification (security)
- Proper logging (Winston/Pino)

**Medium Priority:**
- Database migrations (not synchronize: true)
- Password reset flow
- Docker Compose setup
- API versioning

**Nice to Have:**
- Class-validator for cleaner validation
- Request ID tracking
- Performance monitoring
- Swagger improvements

## File Structure
```
src/
├── controllers/      # HTTP layer (thin)
├── services/         # Business logic
├── repositories/     # Database operations
├── entities/         # TypeORM models
├── middleware/       # Auth middleware
├── lib/              # Shared utilities, types, errors
├── swagger/          # API documentation (modular)
└── __tests__/        # Unit + integration tests
```

## Key Takeaways

**What worked well:**
- Layered architecture made testing easy
- Custom error classes kept responses consistent
- TypeScript caught many bugs at compile time
- Repository pattern made mocking trivial

**What I'd do differently:**
- Use class-validator from the start
- Add refresh tokens upfront
- Set up Docker from day one
- Use a proper logger instead of console.log

**Trade-offs I made:**
- More files for better separation (worth it)
- Manual validation for speed (would change in production)
- No refresh tokens due to time (architecture supports adding them)
- Synchronize: true for dev speed (would use migrations in production)
