# Design Document

## Architecture Boundaries

**Controller Layer** (`src/controllers/`)
- Handles HTTP requests/responses
- Validates request structure using class-validator middleware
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

## Password Reset Strategy

- **Purpose**: Allow users to reset their passwords securely via email-based token flow
- **Endpoints**: 
  - `POST /users/password-reset/request` - Request a password reset token
  - `POST /users/password-reset/reset` - Reset password using token
- **Token Generation**: 
  - JWT tokens with separate secret (`PASSWORD_RESET_SECRET`)
  - Short expiry (configurable via `PASSWORD_RESET_TOKEN_EXPIRES_IN`, defaults to `1h`)
  - Payload: `{ userId: string, email: string }`
  - Algorithm: HS256 (explicitly specified to prevent algorithm confusion)
- **Token Storage**: 
  - Tokens are hashed using scrypt (same as passwords) before storing in database
  - Stored in `password_reset_tokens` table with `userId`, hashed `token`, `expiresAt`, and `usedAt`
  - Index on `userId` for efficient lookups
- **Security Measures**:
  - **User Enumeration Prevention**: Request endpoint always returns success, even if user doesn't exist
  - **One-Time Use**: Tokens marked as used (`usedAt` timestamp) and cannot be reused
  - **Token Invalidation**: Old tokens automatically invalidated when new reset is requested
  - **Expiry Validation**: Checked both in JWT verification and database (`expiresAt` field)
  - **Hashed Storage**: Tokens stored as hashes prevent database compromise from exposing valid tokens
  - **Separate Secret**: Prevents password reset token compromise from affecting other JWT tokens
  - **Timing Attack Prevention**: Token comparison uses hashed storage with timing-safe comparison
- **Password Validation**: Uses existing `PasswordValidator` to ensure new password meets security requirements
- **Flow**:
  1. User requests password reset via `POST /users/password-reset/request` with email
  2. System generates JWT reset token, hashes it, and stores in database
  3. Old reset tokens for user are invalidated
  4. In production, token would be sent via email (not implemented in this endpoint structure)
  5. User submits token and new password via `POST /users/password-reset/reset`
  6. System validates token (JWT verification + database lookup + expiry check + usage check)
  7. System hashes new password and updates user record
  8. Token is marked as used and all tokens for user are invalidated
- **Error Handling**:
  - `ValidationError` (400): Invalid email format, missing fields, weak password
  - `UnauthorizedError` (401): Invalid, expired, or already-used token
- **Cleanup**: Expired tokens can be cleaned up via `deleteExpired()` method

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

## Request Validation Strategy

- **Purpose**: Validate incoming request bodies at the controller layer before they reach the service layer, providing defense-in-depth
- **Implementation**: Uses `class-validator` and `class-transformer` libraries
- **DTO Classes**: All DTOs are classes (not interfaces) with validation decorators:
  - `@IsNotEmpty()`, `@IsString()`, `@IsOptional()` for basic validation
  - `@Length()` for string length constraints
  - Custom validators `@IsValidEmail()` and `@IsValidPassword()` that use existing `EmailValidator` and `PasswordValidator` utilities
- **Validation Middleware**: `validateRequest()` middleware:
  - Transforms plain request body objects to DTO class instances using `plainToInstance()`
  - Validates instances using `validate()` from class-validator
  - Throws `ValidationError` with formatted error messages if validation fails
  - Attaches validated DTO instance to `req.body` if validation passes
- **Integration**: Applied to controller endpoints via inversify-express-utils middleware pattern:
  ```typescript
  @httpPost("/register", validateRequest(RegisterUserDto))
  ```
- **Error Format**: Validation errors are thrown as `ValidationError` and caught by controller error handling, returning `{ error: error.message }` with 400 status
- **Defense-in-Depth**: Service layer validation is maintained alongside controller validation for additional security
- **Custom Validators**: 
  - `IsValidEmail`: Uses existing `EmailValidator` utility for consistency
  - `IsValidPassword`: Uses existing `PasswordValidator` utility for consistency
- **DTOs with Validation**:
  - `RegisterUserDto`: email (valid email), password (valid password), firstName (1-100 chars), lastName (1-100 chars)
  - `LoginDto`: email (valid email), password (required string)
  - `UpdateProfileDto`: firstName (optional, 1-100 chars), lastName (optional, 1-100 chars)
  - `RefreshTokenDto`: refreshToken (required string)
  - `RequestPasswordResetDto`: email (valid email)
  - `ResetPasswordDto`: token (required string), newPassword (valid password)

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
- **Validation Errors**: Controller-level validation errors (from `validateRequest` middleware) are caught by controller try-catch blocks and returned as `{ error: error.message }` with 400 status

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
