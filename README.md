# 🚀 Senior Full Stack Engineer Case Study

## User Authentication Service

Welcome to the marta Senior Full Stack Engineer technical case study. This repository contains a boilerplate microservice architecture that you will use to implement a **User Authentication Service**.

---

## 📋 Overview

Your task is to build a fully functional user authentication service using the provided boilerplate. The service should handle user registration, authentication, and basic user management operations.

### Time Breakdown

- **Setup**: 20 minutes
  - Environment configuration
  - Database setup
  - Understanding boilerplate architecture

- **Main Tasks**: 2.5 hours
  - User entity implementation
  - Password manager service
  - User repository
  - User service
  - User controller
  - Authentication middleware

- **Bonus Tasks**: 1 hour
  - Refresh token mechanism
  - Rate limiting for login attempts
  - Password reset flow (endpoint structure)
  - Request validation using class-validator

- **Manual Testing**: 20 minutes
  - End-to-end API testing
  - Edge case verification
  - Security testing

- **Clean Up**: 20 minutes
  - Code review and refactoring
  - Documentation updates
  - Final testing

**Total**: ~4.5 hours

---

## 📝 Assumptions

The following assumptions were made during implementation:

- **Email Handling**: Emails are normalized to lowercase for consistency and uniqueness checks
- **Password Reset**: Password reset endpoints are implemented but email sending is not integrated (tokens are generated and stored but not sent via email service)
- **Database**: Assumes PostgreSQL is installed, running, and accessible with proper credentials
- **Environment Variables**: All required environment variables must be set (JWT secrets, database credentials, rate limiting config)
- **Token Management**: 
  - Refresh tokens are hashed before storage in database
  - Only one active refresh token per user (old tokens revoked on new login)
  - Password reset tokens are one-time use and hashed before storage
- **Rate Limiting**: Uses email-based rate limiting (not IP-based) to prevent VPN/proxy workarounds
- **Security**: 
  - Password hashing uses scrypt with random salts
  - JWT algorithm explicitly specified as HS256 to prevent algorithm confusion attacks
  - Timing attack prevention via dummy password comparisons
- **Testing**: Integration tests require a test database to be configured separately

---

## 🎯 Requirements

### Core Features

#### 1. User Registration
- Create an endpoint to register new users
- Required fields: `email`, `password`, `firstName`, `lastName`
- Email must be unique and validated
- Password must meet security requirements (minimum 8 characters, at least one uppercase, one lowercase, and one number)

#### 2. User Authentication
- Implement a login endpoint that accepts `email` and `password`
- Return a JWT token upon successful authentication
- Implement proper error handling for invalid credentials

#### 3. User Profile
- Create an endpoint to retrieve the authenticated user's profile
- Create an endpoint to update the user's profile (firstName, lastName)
- Endpoints should be protected and require valid JWT token

#### 4. Password Management
- Implement the `PasswordManagerService` to securely hash passwords using scrypt
- Implement password comparison for authentication

---

## 🏗️ Architecture

The boilerplate follows a clean architecture pattern with:

```
src/
├── controllers/     # HTTP request handlers
├── services/        # Business logic layer
├── repositories/    # Data access layer
├── entities/        # TypeORM entities
├── lib/             # Shared utilities and types
└── events/          # Event handlers (optional)
```

### Tech Stack
- **Runtime:** Node.js with TypeScript
- **Framework:** Express.js with inversify-express-utils
- **Database:** PostgreSQL with TypeORM
- **DI Container:** Inversify
- **Testing:** Jest with Supertest

---

## 📝 Tasks Breakdown

### Task 1: User Entity
Complete the `User` entity in `src/entities/user.ts` with the following fields:
- `id` (UUID, auto-generated)
- `email` (string, unique)
- `password` (string, hashed)
- `firstName` (string)
- `lastName` (string)
- `createdAt` (timestamp)
- `updatedAt` (timestamp)

### Task 2: Password Manager Service
Implement the `PasswordManagerService` in `src/services/password-manager-service.ts`:
- `toHash(password: string)`: Hash a password with a random salt
- `compare(storedPassword: string, suppliedPassword: string)`: Compare a supplied password with a stored hash

### Task 3: User Repository
Implement the `UserRepository` in `src/repositories/user-repository.ts`:
- `findByEmail(email: string)`: Find a user by email
- `findById(id: string)`: Find a user by ID
- `create(userData: CreateUserDto)`: Create a new user
- `update(id: string, userData: UpdateUserDto)`: Update user data

### Task 4: User Service
Implement the `UserService` in `src/services/user-service.ts`:
- `register(userData: RegisterUserDto)`: Register a new user
- `authenticate(email: string, password: string)`: Authenticate user and return JWT
- `getProfile(userId: string)`: Get user profile
- `updateProfile(userId: string, data: UpdateProfileDto)`: Update user profile

### Task 5: User Controller
Implement the `UserController` in `src/controllers/user-controller.ts`:
- `POST /users/register` - Register a new user
- `POST /users/login` - Authenticate and get JWT token
- `GET /users/profile` - Get current user profile (protected)
- `PUT /users/profile` - Update current user profile (protected)

### Task 6: Authentication Middleware
Create a middleware to protect routes that require authentication:
- Validate JWT token from Authorization header
- Extract user information and attach to request

---

## 🔧 Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL database
- Yarn package manager

### Installation

```bash
# Install dependencies
yarn install

# Set up environment variables
cp env.example .env

# Start development server
yarn dev
```

### Database Setup

#### Prerequisites

Make sure PostgreSQL is installed and running on your system.

**For Ubuntu/Debian:**

```bash
# Install PostgreSQL
sudo apt update
sudo apt install postgresql postgresql-contrib

# Start PostgreSQL service
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Set password for postgres user (optional, if not already set)
sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'your_password';"
```

**Verify PostgreSQL is running:**

```bash
sudo systemctl status postgresql
```

#### Setting Up the Database

1. **Configure your `.env` file** with your database credentials:
   ```env
   DATABASE_HOST=localhost
   DATABASE_PORT=5432
   DATABASE_NAME=case_study_db
   DATABASE_USER=postgres
   DATABASE_PASSWORD=your_password
   ```

2. **Run the database setup script:**
   ```bash
   yarn setup:db
   ```

   This script will:
   - Create the `case_study_db` database if it doesn't exist
   - Create all required tables:
     - `users` - User accounts
     - `login_attempts` - Rate limiting for login attempts
     - `password_reset_tokens` - Password reset functionality
     - `refresh_tokens` - JWT refresh token storage

3. **Verify the setup:**
   ```bash
   # Connect to PostgreSQL
   psql -U postgres -d case_study_db

   # List all tables
   \dt

   # Exit psql
   \q
   ```

You should see all four tables listed. The database is now ready to use!

### Environment Variables

Create a `.env` file with the following variables:

```env
PORT=9000
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=case_study_db
DATABASE_USER=postgres
DATABASE_PASSWORD=your_password
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=24h
```

### Running Tests

```bash
# Run all tests
yarn test

# Run tests in watch mode
yarn test:watch
```

---

## 📖 API Documentation

The API is fully documented using Swagger/OpenAPI 3.0. Once the server is running, you can access the interactive API documentation at:

**Swagger UI:** `http://localhost:9000/api-docs`

### Features

- **Interactive API Explorer**: Test all endpoints directly from the browser
- **Complete Schema Documentation**: All request/response models are documented
- **Authentication Support**: Use the "Authorize" button to test protected endpoints with JWT tokens
- **Request/Response Examples**: See example payloads for all endpoints
- **Error Documentation**: All possible error responses are documented with status codes

### Using Swagger UI

1. **Start the server**: `yarn dev` or `yarn start`
2. **Open your browser**: Navigate to `http://localhost:9000/api-docs`
3. **Test endpoints**:
   - Click on any endpoint to expand it
   - Click "Try it out" to test the endpoint
   - Fill in the request body (if required)
   - Click "Execute" to send the request
   - View the response below

### Authentication in Swagger UI

To test protected endpoints (like `/users/profile`):

1. First, use the `/users/login` endpoint to get an access token
2. Copy the `accessToken` from the response
3. Click the "Authorize" button at the top of the Swagger UI
4. Enter `Bearer <your-access-token>` in the value field (include the word "Bearer" followed by a space)
5. Click "Authorize" and then "Close"
6. Now you can test protected endpoints - the token will be automatically included in requests

### Available Endpoints

All endpoints are documented in Swagger UI:

- `POST /api/users/register` - Register a new user
- `POST /api/users/login` - Authenticate and get tokens
- `POST /api/users/refresh` - Refresh access token
- `GET /api/users/profile` - Get user profile (protected)
- `PUT /api/users/profile` - Update user profile (protected)
- `POST /api/users/password-reset/request` - Request password reset
- `POST /api/users/password-reset/reset` - Reset password with token

---

## ✅ Evaluation Criteria

Your submission will be evaluated based on:

### Code Quality (40%)
- Clean, readable, and maintainable code
- Proper TypeScript usage with appropriate types
- Consistent coding style (ESLint & Prettier)
- SOLID principles adherence

### Architecture (25%)
- Proper separation of concerns
- Correct use of dependency injection
- Repository pattern implementation
- Error handling strategy

### Security (20%)
- Secure password hashing implementation
- JWT token handling
- Input validation and sanitization
- Protection against common vulnerabilities

### Testing (15%)
- Unit tests for services
- Integration tests for API endpoints
- Edge case coverage

---

## 📦 Deliverables

1. Complete implementation of all required features
2. Unit tests for services (minimum 80% coverage)
3. Integration tests for API endpoints
4. Brief documentation of your design decisions (add to this README or create DESIGN.md)

---

## 🎁 Bonus Points

These are optional but will be considered favorably:

- [X] Implement refresh token mechanism
- [X] Add rate limiting for login attempts
- [X] Implement password reset flow (endpoint structure only)
- [X] Add request validation using class-validator
- [ ] Docker Compose setup for local development
- [X] API documentation with Swagger/OpenAPI

---

## 📚 Helpful Resources

- [Inversify Documentation](https://inversify.io/)
- [TypeORM Documentation](https://typeorm.io/)
- [Express.js Documentation](https://expressjs.com/)
- [JWT Introduction](https://jwt.io/introduction)

---

## 🤝 Submission

1. Fork this repository
2. Create a new branch with your name: `feature/your-name`
3. Implement the required features
4. Push your changes and create a Pull Request
5. Include any notes or assumptions in your PR description

---

## 🔒 Rate Limiting

### How It Works

Rate limiting protects the login endpoint against brute force attacks by tracking failed login attempts per email address. The system uses a **sliding window algorithm** with configurable limits.

**Key Features:**
- **Email-based tracking**: Uses email address (not IP) as the identifier, preventing VPN/proxy workarounds
- **Database persistence**: Works across multiple server instances
- **Automatic reset**: Successful login immediately resets the attempt counter
- **User enumeration prevention**: Tracks attempts even for non-existent users

**Configuration** (via environment variables):
- `RATE_LIMIT_MAX_ATTEMPTS` (default: 5) - Maximum failed attempts allowed
- `RATE_LIMIT_WINDOW_MS` (default: 900000 = 15 minutes) - Time window for counting attempts
- `RATE_LIMIT_BLOCK_DURATION_MS` (default: 3600000 = 1 hour) - Duration of block after max attempts exceeded

### Example Flow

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

---

## 🔑 Password Reset

### How It Works

The password reset flow allows users to securely reset their passwords using time-limited, one-time-use tokens. The system generates JWT tokens that are hashed before storage in the database.

**Key Security Features:**
- **Token hashing**: Reset tokens are hashed (using scrypt) before storage, preventing database compromise from exposing valid tokens
- **One-time use**: Tokens are marked as used after successful password reset and cannot be reused
- **Short expiry**: Tokens expire after 1 hour (configurable)
- **User enumeration prevention**: Request endpoint always returns success, even if user doesn't exist
- **Token invalidation**: Old tokens are automatically invalidated when a new reset is requested

**Flow:**
1. User requests password reset with email
2. System generates JWT reset token (if user exists)
3. Token is hashed and stored in database
4. Old tokens for user are invalidated
5. User submits token and new password
6. System validates token (JWT verification + database lookup + expiry check + usage check)
7. Password is updated and token is marked as used

### Example Flow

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

### Security Considerations

1. **Token Storage**: Tokens are stored as hashes, so even if the database is compromised, attackers cannot use the tokens
2. **Separate Secret**: Password reset tokens use a separate JWT secret (`PASSWORD_RESET_SECRET`), preventing compromise of other token types
3. **Multiple Validation Layers**: 
   - JWT signature verification
   - Database lookup to ensure token exists
   - Expiry check (both JWT and database)
   - Usage check (one-time use)
   - Hash comparison (timing-safe)
4. **Automatic Cleanup**: Expired tokens can be cleaned up via repository methods

---

## 🔐 Password Hashing & Security

### How Passwords Are Hashed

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

### Example: Password Hashing Flow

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

---

## 📌 Additional Notes

- **Docker**: Docker Compose setup was not implemented due to time constraints and to avoid giving false impression of expertise in containerization. I have some working knowledge and from that experience do not see it a problem in the future :)
- **API Documentation**: Swagger/OpenAPI documentation is now available at `/api-docs` with full interactive API explorer. The API structure is also documented in DESIGN.md and USAGE.md
- **Email Service**: Password reset tokens are generated and stored securely, but actual email delivery is not implemented (would require email service integration in production)
- **Test Coverage**: Unit tests and integration tests are comprehensive, with integration tests requiring separate test database configuration

---

## ❓ Questions?

If you have any questions about the requirements or need clarification, please reach out to your hiring contact.

**Good luck! We're excited to see your solution.** 🎉
