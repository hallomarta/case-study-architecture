# Design Document

## Architecture Boundaries

**Controller Layer** (`src/controllers/`)
- Handles HTTP requests/responses
- Validates request structure
- Delegates business logic to services
- Maps service errors to HTTP status codes
- Example: `UserController` handles `/users/*` routes

**Service Layer** (`src/services/`)
- Contains business logic and validation rules
- Orchestrates multiple repositories/services
- Generates JWT tokens
- Throws domain-specific errors (ValidationError, ConflictError, etc.)
- Example: `UserService` validates email/password, checks uniqueness, generates tokens

**Repository Layer** (`src/repositories/`)
- Abstracts database access (TypeORM)
- Handles data persistence operations
- Returns domain entities
- Example: `UserRepository` provides `findByEmail`, `findById`, `create`, `update`

## Password Hashing Strategy

- **Algorithm**: scrypt (Node.js crypto module)
- **Salt**: 32 bytes (64 hex characters), randomly generated per user
- **Hash**: 64 bytes (128 hex characters)
- **Storage Format**: `{salt}:{hash}` (hex-encoded, colon-separated)
  - Example: `a1b2c3...64chars:1a2b3c...128chars`
- **Comparison**: Uses `crypto.timingSafeEqual()` to prevent timing attacks
- **Implementation**: `PasswordManagerService` handles hashing and verification

## JWT Strategy

- **Payload**: `{ userId: string, email: string }`
- **Algorithm**: HS256 (explicitly specified to prevent algorithm confusion)
- **Expiry**: Configurable via `JWT_EXPIRES_IN` env var, defaults to `24h`
- **Secret**: Stored in `JWT_SECRET` environment variable
- **Middleware**: `requireAuth` validates token from `Authorization: Bearer <token>` header
- **Request Extension**: Attaches `req.user = { id, email }` to authenticated requests
- **Error Handling**: Throws `UnauthorizedError` for missing/invalid/expired tokens

## Error Handling Strategy

- **Custom Error Classes**: 
  - `ValidationError` (400) - Invalid input data
  - `UnauthorizedError` (401) - Authentication failures
  - `NotFoundError` (404) - Resource not found
  - `ConflictError` (409) - Resource conflicts (e.g., duplicate email)
- **Centralized Handler**: `errorHandler` middleware maps errors to HTTP status codes
- **Response Format**: `{ error: { message: string, code?: string } }`
- **Controller Pattern**: Controllers catch service errors and return appropriate status codes, with fallback to error handler middleware

## Testing Strategy

**Unit Tests** (`*.test.ts`)
- Mock all dependencies (services, repositories, database)
- Test individual components in isolation
- Fast execution, no external dependencies
- Examples: `user-controller.test.ts` mocks `UserService`, `user-repository.test.ts` mocks TypeORM

**Integration Tests** (`*.integration.test.ts`)
- Use real database (PostgreSQL via test setup)
- Wire up full dependency chain (controller → service → repository → database)
- Test end-to-end request/response flows
- Database cleaned between tests via `cleanDatabase()` helper
- Example: `user-controller.integration.test.ts` tests full HTTP request flow

**Test Database Setup**: `test-db-setup.ts` provides `getTestDataSource()`, `cleanDatabase()`, `closeDatabase()` utilities

## Implementation Methodology

Tasks are broken up into manageable pieces, each run through plan mode for verification. After implementation, results are checked and verified again with AI assistance to ensure correctness and completeness.
