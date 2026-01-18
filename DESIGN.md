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

### Password Hashing Details

The system uses the **scrypt** algorithm (via Node.js `crypto` module) to securely hash passwords before storing them in the database. scrypt is a memory-hard key derivation function designed to be resistant to both brute-force and hardware-based attacks.

**Hashing Process:**

1. **Salt Generation**: A random 32-byte (256-bit) salt is generated for each password using `crypto.randomBytes()`
2. **Hash Creation**: The password is hashed using scrypt with:
   - Input: Password (UTF-8 encoded)
   - Salt: Random 32-byte salt
   - Key Length: 64 bytes (512-bit output)
3. **Storage Format**: The salt and hash are stored together in the format: `{salt}:{hash}` (hex-encoded, colon-separated)

**Example:**
```
Password: "MySecurePass123"
Salt: a1b2c3d4e5f6... (64 hex characters = 32 bytes)
Hash: 1a2b3c4d5e6f... (128 hex characters = 64 bytes)
Stored: "a1b2c3d4e5f6...64chars:1a2b3c4d5e6f...128chars"
```

### Password Verification Process

When a user attempts to log in, the system verifies the password as follows:

1. **Extract Salt**: Split the stored hash to get the salt and hash components
2. **Re-hash Input**: Hash the supplied password using the extracted salt
3. **Compare Hashes**: Use `crypto.timingSafeEqual()` to compare the newly generated hash with the stored hash
4. **Return Result**: Return `true` if hashes match, `false` otherwise

**Why `timingSafeEqual()`?**
- Prevents timing attacks by ensuring comparison always takes the same amount of time
- Regular string comparison (`===`) can leak information through timing differences
- Critical for security: attackers can't determine how many characters matched by measuring response time

### Security Features

**1. Unique Salt Per Password**
- Each password gets a unique random salt
- Prevents rainbow table attacks (pre-computed hash tables are useless)
- Even identical passwords produce different hashes

**2. scrypt Algorithm**
- **Memory-hard**: Requires significant memory to compute, making GPU/ASIC attacks expensive
- **CPU-intensive**: Designed to be slow, making brute-force attacks impractical
- **Industry standard**: Recommended by security experts (NIST, OWASP)

**3. Timing Attack Prevention**
- Uses `crypto.timingSafeEqual()` for hash comparison
- Comparison time is constant regardless of how many characters match
- Prevents attackers from learning password information through timing analysis

**4. Proper Error Handling**
- Invalid hash formats are handled gracefully
- Empty passwords are rejected
- Malformed stored hashes return `false` instead of throwing errors

**5. Hash Length**
- 64-byte (512-bit) hash output provides strong security
- Even with quantum computing advances, 512-bit hashes remain secure

### Password Hashing Flow Examples

**Registration:**
```
User Input: "SecurePass123"
  ↓
Salt Generated: randomBytes(32) → "a1b2c3..."
  ↓
scrypt(password="SecurePass123", salt="a1b2c3...", keyLength=64)
  ↓
Hash Generated: "1a2b3c4d..."
  ↓
Stored in DB: "a1b2c3...64chars:1a2b3c4d...128chars"
```

**Login Verification:**
```
User Input: "SecurePass123"
Stored Hash: "a1b2c3...64chars:1a2b3c4d...128chars"
  ↓
Extract Salt: "a1b2c3..."
Extract Stored Hash: "1a2b3c4d..."
  ↓
scrypt(password="SecurePass123", salt="a1b2c3...", keyLength=64)
  ↓
New Hash: "1a2b3c4d..."
  ↓
timingSafeEqual(newHash, storedHash) → true
  ↓
Authentication Success ✓
```

### Why This Approach Is Secure

1. **Resistant to Rainbow Tables**: Unique salts make pre-computed hash tables useless
2. **Resistant to Brute Force**: scrypt's memory-hardness makes brute-force attacks computationally expensive
3. **Resistant to Timing Attacks**: Constant-time comparison prevents information leakage
4. **Future-Proof**: 512-bit hashes provide strong security even against future threats
5. **Industry Best Practice**: scrypt is recommended by security standards (NIST, OWASP)

### Security Comparison

**What happens if the database is compromised?**

- ✅ **Passwords are safe**: Hashed passwords cannot be reversed to get the original password
- ✅ **Salts are unique**: Even if two users have the same password, their hashes are different
- ✅ **Brute force is expensive**: scrypt makes brute-force attacks computationally prohibitive
- ⚠️ **Weak passwords are still vulnerable**: Users with weak passwords (e.g., "password123") can still be cracked through dictionary attacks, which is why password policy enforcement is important

**Best Practices Enforced:**
- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- (Note: Special characters are not required but recommended)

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

### Password Reset Example Flow

**Step 1: Request Password Reset**
```bash
POST /api/users/password-reset/request
Content-Type: application/json

{
  "email": "user@example.com"
}
```

**Response** (always returns success to prevent user enumeration):
```json
HTTP/1.1 200 OK
{
  "message": "If the email exists, a password reset link has been sent"
}
```

**What happens behind the scenes:**
- If user exists: JWT token generated, hashed, and stored in database
- If user doesn't exist: Returns success silently (prevents enumeration)
- Old tokens for the user are invalidated

**Step 2: Reset Password with Token**
```bash
POST /api/users/password-reset/reset
Content-Type: application/json

{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "newPassword": "NewSecurePass123"
}
```

**Success Response:**
```json
HTTP/1.1 200 OK
{
  "message": "Password has been reset successfully"
}
```

**Error Responses:**

**Invalid/Expired Token:**
```json
HTTP/1.1 401 Unauthorized
{
  "error": "Reset token expired"
}
```

**Token Already Used:**
```json
HTTP/1.1 401 Unauthorized
{
  "error": "Reset token has already been used"
}
```

**Weak Password:**
```json
HTTP/1.1 400 Bad Request
{
  "error": "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number"
}
```

### Password Reset Security Considerations

1. **Token Storage**: Tokens are stored as hashes, so even if the database is compromised, attackers cannot use the tokens
2. **Separate Secret**: Password reset tokens use a separate JWT secret (`PASSWORD_RESET_SECRET`), preventing compromise of other token types
3. **Multiple Validation Layers**: 
   - JWT signature verification
   - Database lookup to ensure token exists
   - Expiry check (both JWT and database)
   - Usage check (one-time use)
   - Hash comparison (timing-safe)
4. **Automatic Cleanup**: Expired tokens can be cleaned up via repository methods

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

### Rate Limiting Example Flows

**Scenario 1: Normal Login**
```
1. User attempts login with correct credentials
   → Rate limit check passes
   → Authentication succeeds
   → Attempt counter reset to 0
   → Returns JWT tokens
```

**Scenario 2: Multiple Failed Attempts**
```
1. Attempt 1: Wrong password → Counter: 1/5
2. Attempt 2: Wrong password → Counter: 2/5
3. Attempt 3: Wrong password → Counter: 3/5
4. Attempt 4: Wrong password → Counter: 4/5
5. Attempt 5: Wrong password → Counter: 5/5
6. Attempt 6: Blocked!
   → HTTP 429 Too Many Requests
   → Response: { "error": "Too many login attempts. Please try again later.", "retryAfter": 3600 }
   → Email blocked for 1 hour
```

**Scenario 3: Successful Login After Failures**
```
1. Attempt 1: Wrong password → Counter: 1/5
2. Attempt 2: Wrong password → Counter: 2/5
3. Attempt 3: Correct password → Counter: 0/5 (reset)
   → Authentication succeeds
   → Returns JWT tokens
```

**Example API Response (Rate Limited):**
```json
HTTP/1.1 429 Too Many Requests
{
  "error": "Too many login attempts. Please try again later.",
  "retryAfter": 3600
}
```

The `retryAfter` field indicates the number of seconds until the user can try again.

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

## Service Layer Details

### UserService (`src/services/user/`)

**Purpose**: Core business logic for user management, authentication, and authorization.

**Interface**: `UserService` defines 7 methods:
- `register(userData: RegisterUserDto): Promise<PublicUserDto>` - User registration
- `authenticate(email: string, password: string): Promise<TokenResponseDto>` - User login
- `refreshToken(refreshToken: string): Promise<TokenResponseDto>` - Refresh access token
- `getProfile(userId: string): Promise<PublicUserDto>` - Get user profile
- `updateProfile(userId: string, data: UpdateProfileDto): Promise<PublicUserDto>` - Update user profile
- `requestPasswordReset(email: string): Promise<void>` - Request password reset token
- `resetPassword(token: string, newPassword: string): Promise<void>` - Reset password with token

**Implementation**: `UserServiceImpl`
- **Dependencies**: `UserRepository`, `PasswordManagerService`, `RefreshTokenRepository`, `RateLimitService`, `PasswordResetTokenRepository`
- **Responsibilities**:
  - Email and password validation using `EmailValidator` and `PasswordValidator`
  - Password hashing via `PasswordManagerService`
  - JWT token generation (access and refresh tokens)
  - Rate limiting integration for login attempts
  - User enumeration prevention in password reset flow
  - Input sanitization (trimming, normalization)
- **Security Features**:
  - Timing attack prevention in authentication (dummy password comparison for non-existent users)
  - Email normalization (lowercase) for consistency
  - Password policy enforcement
  - Token expiry validation
  - One-time use tokens for password reset
- **Error Handling**: Throws domain-specific errors (`ValidationError`, `ConflictError`, `UnauthorizedError`, `NotFoundError`)

### PasswordManagerService (`src/services/password-manager/`)

**Purpose**: Secure password hashing and verification.

**Interface**: `PasswordManagerService` defines 2 methods:
- `toHash(password: string): Promise<string>` - Hash a password with random salt
- `compare(storedPassword: string, suppliedPassword: string): Promise<boolean>` - Compare password with hash

**Implementation**: `PasswordManagerServiceImpl`
- **Algorithm**: scrypt (Node.js crypto module)
- **Configuration**:
  - Salt length: 32 bytes (64 hex characters)
  - Key length: 64 bytes (128 hex characters)
  - Cost parameter: Default scrypt parameters
- **Storage Format**: `{salt}:{hash}` (hex-encoded, colon-separated)
- **Security Features**:
  - Random salt generation per password
  - Timing-safe comparison using `crypto.timingSafeEqual()`
  - Proper error handling for invalid hash formats
- **Usage**: Used for password hashing, refresh token hashing, and password reset token hashing

### RateLimitService (`src/services/rate-limit/`)

**Purpose**: Protect against brute force attacks on login endpoint.

**Interface**: `RateLimitService` defines 3 methods:
- `checkRateLimit(identifier: string): Promise<void>` - Check if identifier is rate limited
- `recordFailedAttempt(identifier: string): Promise<void>` - Record failed login attempt
- `recordSuccessfulAttempt(identifier: string): Promise<void>` - Reset rate limit on success

**Implementation**: `RateLimitServiceImpl`
- **Dependencies**: `LoginAttemptRepository`
- **Algorithm**: Sliding window with configurable limits
- **Configuration** (via environment variables):
  - `RATE_LIMIT_MAX_ATTEMPTS`: Maximum failed attempts (default: 5)
  - `RATE_LIMIT_WINDOW_MS`: Time window in milliseconds (default: 900000 = 15 minutes)
  - `RATE_LIMIT_BLOCK_DURATION_MS`: Block duration in milliseconds (default: 3600000 = 1 hour)
- **Behavior**:
  - Tracks attempts per email address (not IP, prevents VPN/proxy workarounds)
  - Sliding window resets when window expires
  - Successful login immediately resets counter (good UX)
  - Throws `TooManyRequestsError` with `retryAfter` when blocked
- **Security**: Prevents both brute force attacks and user enumeration

## Repository Layer Details

### UserRepository (`src/repositories/user/`)

**Purpose**: Data access layer for user entities.

**Interface**: `UserRepository` defines 4 methods:
- `findByEmail(email: string): Promise<User | null>` - Find user by email
- `findById(id: string): Promise<User | null>` - Find user by ID
- `create(userData: CreateUserDto): Promise<User>` - Create new user
- `update(id: string, userData: UpdateUserDto): Promise<User>` - Update user

**Implementation**: `UserRepositoryImpl`
- **Dependencies**: TypeORM `DataSource` (injected as `TYPES.DB`)
- **Entity**: `User` (table: `users`)
- **Features**:
  - Email uniqueness enforced at database level (unique constraint)
  - Handles unique constraint violations and converts to errors
  - Returns null for not found (service layer handles NotFoundError)
  - Uses TypeORM parameterized queries (SQL injection protection)

### RefreshTokenRepository (`src/repositories/refresh-token/`)

**Purpose**: Data access for refresh token storage and management.

**Interface**: `RefreshTokenRepository` defines methods for:
- Finding tokens by user ID
- Creating new tokens
- Deleting tokens (by ID or by user ID)
- Cleaning up expired tokens

**Implementation**: `RefreshTokenRepositoryImpl`
- **Dependencies**: TypeORM `DataSource`
- **Entity**: `RefreshToken` (table: `refresh_tokens`)
- **Features**:
  - Stores hashed tokens (not plaintext)
  - Index on `userId` for efficient lookups
  - Cascade delete when user is deleted
  - Expiry tracking via `expiresAt` timestamp
- **Security**: Tokens stored as hashes prevent database compromise from exposing valid tokens

### LoginAttemptRepository (`src/repositories/login-attempt/`)

**Purpose**: Data access for rate limiting tracking.

**Interface**: `LoginAttemptRepository` defines methods for:
- Finding attempts by identifier (email)
- Creating or updating attempt records
- Resetting attempts
- Deleting expired blocks

**Implementation**: `LoginAttemptRepositoryImpl`
- **Dependencies**: TypeORM `DataSource`
- **Entity**: `LoginAttempt` (table: `login_attempts`)
- **Features**:
  - Index on `identifier` for efficient lookups
  - Tracks attempt count and `blockedUntil` timestamp
  - Supports sliding window algorithm
  - Automatic cleanup of expired blocks

### PasswordResetTokenRepository (`src/repositories/password-reset-token/`)

**Purpose**: Data access for password reset token storage.

**Interface**: `PasswordResetTokenRepository` defines methods for:
- Finding tokens by user ID
- Creating new tokens
- Marking tokens as used
- Deleting tokens (by ID or by user ID)
- Cleaning up expired tokens

**Implementation**: `PasswordResetTokenRepositoryImpl`
- **Dependencies**: TypeORM `DataSource`
- **Entity**: `PasswordResetToken` (table: `password_reset_tokens`)
- **Features**:
  - Stores hashed tokens (not plaintext)
  - Index on `userId` for efficient lookups
  - Tracks `expiresAt` and `usedAt` timestamps
  - Cascade delete when user is deleted
- **Security**: One-time use tokens, hashed storage, automatic expiry

## Task Breakdown with Implementation Details

### Task 1: User Entity
**File**: `src/entities/user.ts`
- **Fields**: `id` (UUID), `email` (unique), `password` (hashed), `firstName`, `lastName`, `createdAt`, `updatedAt`
- **Decorators**: TypeORM decorators for entity mapping
- **Relations**: Referenced by `RefreshToken` and `PasswordResetToken` entities

### Task 2: Password Manager Service
**Files**: 
- `src/services/password-manager/password-manager-service.interface.ts`
- `src/services/password-manager/password-manager-service.impl.ts`
- **Implementation**: Uses Node.js `crypto.scrypt` with promisify
- **Security**: Random salt, timing-safe comparison, proper error handling
- **Testing**: Unit tests cover hashing, comparison, and edge cases

### Task 3: User Repository
**Files**:
- `src/repositories/user/user-repository.interface.ts`
- `src/repositories/user/user-repository.impl.ts`
- **Implementation**: TypeORM repository pattern
- **Error Handling**: Converts database errors to domain errors
- **Testing**: Unit tests with mocked TypeORM, integration tests with real database

### Task 4: User Service
**Files**:
- `src/services/user/user-service.interface.ts`
- `src/services/user/user-service.impl.ts`
- **Implementation**: Orchestrates repositories and services
- **Features**: Registration, authentication, token refresh, profile management, password reset
- **Security**: Input validation, password hashing, JWT generation, rate limiting
- **Testing**: Comprehensive unit tests with mocked dependencies

### Task 5: User Controller
**File**: `src/controllers/user-controller.ts`
- **Endpoints**:
  - `POST /users/register` - Register new user
  - `POST /users/login` - Authenticate and get tokens
  - `POST /users/refresh` - Refresh access token
  - `GET /users/profile` - Get user profile (protected)
  - `PUT /users/profile` - Update user profile (protected)
  - `POST /users/password-reset/request` - Request password reset
  - `POST /users/password-reset/reset` - Reset password
- **Middleware**: `validateRequest`, `requireAuth`, `rateLimitLogin`
- **Error Handling**: Maps service errors to HTTP status codes
- **Testing**: Unit tests with mocked service, integration tests with real database

### Task 6: Authentication Middleware
**File**: `src/lib/middlewares/auth.ts`
- **Function**: `requireAuth` middleware
- **Behavior**: Validates JWT from `Authorization: Bearer <token>` header
- **Security**: Explicit algorithm specification (HS256), payload validation
- **Request Extension**: Attaches `req.user = { id, email }` to authenticated requests
- **Testing**: Unit tests for various token scenarios

## Data Flow Diagrams

### User Registration Flow
```
Client → Controller (validateRequest) → UserService.register()
  → EmailValidator.validate()
  → PasswordValidator.validate()
  → UserRepository.findByEmail() (check uniqueness)
  → PasswordManagerService.toHash()
  → UserRepository.create()
  → Return PublicUserDto
```

### User Authentication Flow
```
Client → Controller (validateRequest, rateLimitLogin) → UserService.authenticate()
  → RateLimitService.checkRateLimit()
  → UserRepository.findByEmail()
  → PasswordManagerService.compare() (with timing attack prevention)
  → RateLimitService.recordFailedAttempt() or recordSuccessfulAttempt()
  → JWT token generation (access + refresh)
  → RefreshTokenRepository.deleteByUserId() (revoke old tokens)
  → PasswordManagerService.toHash() (hash refresh token)
  → RefreshTokenRepository.create()
  → Return TokenResponseDto
```

### Token Refresh Flow
```
Client → Controller (validateRequest) → UserService.refreshToken()
  → JWT verify (refresh token)
  → RefreshTokenRepository.findByUserId()
  → Check expiry and usage
  → PasswordManagerService.compare() (verify token hash)
  → UserRepository.findById()
  → Generate new access token
  → Return TokenResponseDto (same refresh token)
```

### Password Reset Flow
```
Request: Client → Controller → UserService.requestPasswordReset()
  → EmailValidator.validate()
  → UserRepository.findByEmail() (silent if not found - enumeration prevention)
  → PasswordResetTokenRepository.deleteByUserId() (invalidate old tokens)
  → Generate JWT reset token
  → PasswordManagerService.toHash() (hash token)
  → PasswordResetTokenRepository.create()
  → Return success (always)

Reset: Client → Controller → UserService.resetPassword()
  → PasswordValidator.validate()
  → JWT verify (reset token)
  → PasswordResetTokenRepository.findByUserId()
  → Check expiry and usage
  → PasswordManagerService.compare() (verify token hash)
  → PasswordManagerService.toHash() (hash new password)
  → UserRepository.update()
  → PasswordResetTokenRepository.markAsUsed()
  → PasswordResetTokenRepository.deleteByUserId()
  → Return success
```

## Security Considerations by Feature

### User Registration
- **Email Validation**: Format validation prevents invalid emails
- **Password Policy**: Enforced at both DTO and service layer
- **Uniqueness Check**: Database-level unique constraint + application-level check
- **Password Hashing**: Secure scrypt hashing before storage
- **Input Sanitization**: Trimming and normalization

### User Authentication
- **Rate Limiting**: Prevents brute force attacks
- **Timing Attack Prevention**: Dummy password comparison for non-existent users
- **Token Security**: Separate secrets, explicit algorithms, proper expiry
- **Refresh Token Security**: Hashed storage, database validation, revocation

### Profile Management
- **Authentication Required**: Protected by `requireAuth` middleware
- **Input Validation**: Length constraints, optional fields handled properly
- **Authorization**: Users can only update their own profile (via userId from token)

### Password Reset
- **User Enumeration Prevention**: Always returns success
- **Token Security**: Hashed storage, one-time use, short expiry
- **Token Validation**: Multiple layers (JWT, database, expiry, usage)
- **Password Policy**: New password must meet requirements

## Testing Strategy Details

### Unit Test Coverage
- **Services**: All service methods tested with mocked dependencies
- **Repositories**: All repository methods tested with mocked TypeORM
- **Middlewares**: All middleware functions tested with mocked requests
- **Validators**: All validation logic tested
- **Error Handling**: All error scenarios tested

### Integration Test Coverage
- **End-to-End Flows**: Full HTTP request/response cycles
- **Database Operations**: Real database interactions
- **Error Scenarios**: Validation errors, authentication failures, etc.
- **Edge Cases**: Boundary conditions, concurrent operations

### Test Utilities
- **test-db-setup.ts**: Provides database setup/teardown utilities
- **Mock Factories**: Consistent mock data generation
- **Helper Functions**: Reusable test utilities

## Implementation Methodology

Tasks are broken up into manageable pieces, each run through plan mode for verification. After implementation, results are checked and verified again with AI assistance to ensure correctness and completeness.

## Dependency Injection Configuration

**File**: `inversify.config.ts`
- **Container**: Inversify container for dependency management
- **Bindings**: All services and repositories bound to their interfaces
- **DataSource**: Initialized in `src/index.ts` and bound to `TYPES.DB`

**File**: `src/index.ts`
- **Initialization**: Database connection initialized before server starts
- **Error Handling**: Proper error handling and process exit on failure
- **Server Setup**: InversifyExpressServer configured with error handler middleware

## Potential Improvements

This section outlines reasonable improvements that could enhance the current architecture, security, maintainability, and production-readiness of the system.

### Infrastructure & DevOps

**Database Migrations**
- Replace `synchronize: false` with proper TypeORM migrations
- Enable version-controlled database schema changes
- Support rollback capabilities for production deployments
- Benefits: Better control over schema evolution, safer production deployments

**Docker & Containerization**
- Create Dockerfile for consistent deployment environments
- Add docker-compose.yml for local development with PostgreSQL
- Include health checks and proper signal handling
- Benefits: Reproducible environments, easier onboarding, production-ready deployment

**CI/CD Pipeline**
- Automated testing on pull requests
- Automated builds and deployments
- Integration with code quality tools (ESLint, Prettier, type checking)
- Benefits: Faster feedback, consistent quality, reduced manual errors

**Health Check Endpoint**
- Add `GET /health` endpoint for monitoring and load balancer checks
- Include database connectivity status
- Return service status and version information
- Benefits: Better observability, automated health monitoring

### Security Enhancements

**Email Service Integration**
- Integrate email service (SendGrid, AWS SES, etc.) for password reset emails
- Send actual password reset links instead of just generating tokens
- Add email verification on registration
- Benefits: Complete password reset flow, improved security, user verification

**Refresh Token Rotation**
- Implement refresh token rotation on each refresh request
- Issue new refresh token and invalidate old one
- Reduces impact of token compromise
- Benefits: Enhanced security, limits token reuse window

**Account Lockout**
- Add account lockout after multiple failed login attempts (beyond rate limiting)
- Require admin intervention or time-based unlock
- Different from rate limiting (temporary vs. persistent lockout)
- Benefits: Additional security layer for compromised accounts

**Two-Factor Authentication (2FA)**
- Add optional 2FA using TOTP (Time-based One-Time Password)
- Store 2FA secrets securely
- Require 2FA code on login for enabled accounts
- Benefits: Significantly enhanced account security

**CORS Configuration**
- Configure proper CORS policies for production
- Whitelist specific origins instead of allowing all
- Support credentials and proper headers
- Benefits: Prevents unauthorized cross-origin requests

**Request Size Limits**
- Add body-parser size limits to prevent DoS attacks
- Configure appropriate limits for different endpoints
- Return clear error messages for oversized requests
- Benefits: Protection against resource exhaustion attacks

### Observability & Monitoring

**Structured Logging**
- Replace console.log with structured logging (Winston, Pino)
- Include request IDs for tracing
- Log levels (error, warn, info, debug) with appropriate filtering
- Benefits: Better debugging, production monitoring, log aggregation

**Request/Response Logging Middleware**
- Log incoming requests with method, path, IP, user ID
- Log response status codes and timing
- Exclude sensitive data (passwords, tokens)
- Benefits: Audit trail, performance monitoring, security analysis

**Error Tracking**
- Integrate error tracking service (Sentry, Rollbar)
- Capture stack traces and context
- Alert on critical errors
- Benefits: Proactive issue detection, faster debugging

**Metrics & Analytics**
- Add metrics collection (Prometheus, StatsD)
- Track endpoint usage, response times, error rates
- Monitor database query performance
- Benefits: Performance insights, capacity planning

### Performance & Scalability

**Caching Layer**
- Add Redis for caching frequently accessed data
- Cache user profiles, rate limit data
- Implement cache invalidation strategies
- Benefits: Reduced database load, faster response times

**Database Connection Pooling**
- Optimize TypeORM connection pool settings
- Configure appropriate pool size for expected load
- Monitor connection pool metrics
- Benefits: Better resource utilization, improved performance

**Response Compression**
- Add compression middleware (gzip/brotli)
- Compress JSON responses for large payloads
- Benefits: Reduced bandwidth, faster client-side performance

**Pagination & Filtering**
- Add pagination to list endpoints (if added in future)
- Implement filtering and sorting capabilities
- Benefits: Better performance for large datasets, improved UX

### API Enhancements

**API Versioning**
- Implement API versioning strategy (URL-based: `/api/v1/users`)
- Support multiple versions simultaneously
- Gradual migration path for breaking changes
- Benefits: Backward compatibility, smoother upgrades

**Rate Limiting Expansion**
- Extend rate limiting beyond login endpoint
- Add rate limits to registration, password reset requests
- Different limits for different endpoints
- Benefits: Protection against abuse, fair resource usage

**Input Sanitization**
- Add HTML/script sanitization for user inputs
- Prevent XSS attacks in stored data
- Sanitize before database storage
- Benefits: Protection against injection attacks

**Request Validation Enhancement**
- Add more granular validation error messages
- Return field-level error details
- Support internationalization of error messages
- Benefits: Better developer experience, clearer error feedback

### Code Quality & Maintainability

**API Documentation**
- ✅ **Completed**: Swagger/OpenAPI documentation implemented
- Consider adding more detailed examples and use cases
- Benefits: Better developer onboarding, API discoverability

**Type Safety Improvements**
- Add stricter TypeScript configurations
- Use branded types for IDs (UserId, Email, etc.)
- Reduce use of `any` types
- Benefits: Catch errors at compile time, better IDE support

**Code Organization**
- Consider feature-based folder structure for larger codebases
- Separate domain logic from infrastructure concerns
- Benefits: Better scalability, easier navigation

**Testing Enhancements**
- Add E2E tests with real HTTP requests
- Increase test coverage for edge cases
- Add performance/load testing
- Benefits: Higher confidence in deployments

### User Experience

**Email Notifications**
- Send welcome emails on registration
- Notify users of profile changes
- Alert on suspicious login attempts
- Benefits: Better user engagement, security awareness

**Session Management**
- Track active sessions per user
- Allow users to view and revoke sessions
- Support "logout all devices" functionality
- Benefits: Better security control for users

**Audit Logging**
- Log all user actions (login, profile updates, password changes)
- Store audit logs separately with timestamps and IP addresses
- Support compliance requirements
- Benefits: Security auditing, compliance, debugging

**Password History**
- Prevent reuse of recent passwords
- Store password history (hashed) for last N passwords
- Benefits: Enhanced security, prevents password cycling

### Future Considerations

**Multi-tenancy Support**
- Add organization/tenant isolation
- Support multiple organizations per user
- Benefits: SaaS capabilities, enterprise features

**Role-Based Access Control (RBAC)**
- Add user roles and permissions
- Support admin, moderator, user roles
- Benefits: Flexible authorization, enterprise features

**OAuth2/OpenID Connect**
- Support social login (Google, GitHub, etc.)
- OAuth2 provider integration
- Benefits: Improved UX, reduced password management

**GraphQL API**
- Add GraphQL endpoint alongside REST
- Support flexible querying
- Benefits: More flexible client queries, reduced over-fetching

These improvements should be prioritized based on business needs, security requirements, and scalability goals. Not all improvements are necessary for every use case, but they represent reasonable enhancements for a production-ready authentication service.
