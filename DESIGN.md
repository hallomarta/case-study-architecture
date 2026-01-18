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

### Access Tokens
- **Payload**: `{ userId: string, email: string }`
- **Algorithm**: HS256 (explicitly specified to prevent algorithm confusion)
- **Expiry**: Configurable via `JWT_EXPIRES_IN` env var, defaults to `24h`
- **Secret**: Stored in `JWT_SECRET` environment variable
- **Middleware**: `requireAuth` validates token from `Authorization: Bearer <token>` header
- **Request Extension**: Attaches `req.user = { id, email }` to authenticated requests
- **Error Handling**: Throws `UnauthorizedError` for missing/invalid/expired tokens

### Refresh Tokens
- **Purpose**: Long-lived tokens used to obtain new access tokens without re-authentication
- **Payload**: `{ userId: string, email: string }` (same as access tokens)
- **Algorithm**: HS256 (explicitly specified to prevent algorithm confusion)
- **Expiry**: Configurable via `JWT_REFRESH_EXPIRES_IN` env var, defaults to `7d`
- **Secret**: Stored in `JWT_REFRESH_SECRET` environment variable (separate from access token secret)
- **Storage**: Refresh tokens are hashed using scrypt (same as passwords) before storing in database
- **Database**: Stored in `refresh_tokens` table with `userId`, hashed `token`, and `expiresAt`
- **Revocation**: Old refresh tokens are automatically revoked when user logs in (one active token per user)
- **Validation**: Refresh tokens are validated against database before use to ensure they haven't been revoked
- **Security**: 
  - Tokens stored as hashes prevent database compromise from exposing valid tokens
  - Separate secret prevents access token compromise from affecting refresh tokens
  - Database validation ensures tokens can be revoked
  - Expired tokens are automatically cleaned up
- **Flow**: 
  1. Login returns both `accessToken` and `refreshToken`
  2. Client uses `accessToken` for API requests
  3. When `accessToken` expires, client sends `refreshToken` to `/users/refresh` endpoint
  4. Server validates refresh token and returns new `accessToken` (same `refreshToken` is returned, no rotation)
  5. New login revokes previous refresh token

## Rate Limiting Strategy

- **Purpose**: Protect login endpoint against brute force attacks
- **Storage**: Database-based approach using `login_attempts` table
- **Identifier**: Email address (more secure than IP, works across networks and VPNs)
- **Algorithm**: Sliding window with configurable limits
- **Configuration**:
  - `RATE_LIMIT_MAX_ATTEMPTS` (default: 5) - Maximum failed attempts allowed
  - `RATE_LIMIT_WINDOW_MS` (default: 900000 = 15 minutes) - Time window for counting attempts
  - `RATE_LIMIT_BLOCK_DURATION_MS` (default: 3600000 = 1 hour) - Duration of block after max attempts exceeded
- **Behavior**:
  - Failed login attempts increment counter per email address
  - After max attempts exceeded, email is blocked for configured duration
  - Successful login immediately resets attempt counter (good UX)
  - Blocked users receive 429 status with `retryAfter` header indicating seconds until unblock
  - Attempts are tracked even for non-existent users (prevents enumeration attacks)
- **Implementation**:
  - `LoginAttempt` entity stores attempts, identifier, and `blockedUntil` timestamp
  - `RateLimitService` handles rate limiting logic and attempt tracking
  - `rateLimitLogin` middleware checks rate limit before processing login request
  - `UserService.authenticate()` records failed/successful attempts
- **Security Considerations**:
  - Email-based tracking prevents IP-based workarounds (VPN, proxy)
  - Database persistence works across multiple server instances
  - Automatic cleanup of expired blocks via `deleteExpired()` method
  - Prevents both brute force and enumeration attacks

## Error Handling Strategy

- **Custom Error Classes**: 
  - `ValidationError` (400) - Invalid input data
  - `UnauthorizedError` (401) - Authentication failures
  - `NotFoundError` (404) - Resource not found
  - `ConflictError` (409) - Resource conflicts (e.g., duplicate email)
  - `TooManyRequestsError` (429) - Rate limit exceeded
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
