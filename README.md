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
- **Testing**: Integration tests require a test database to be configured separately

For detailed technical implementation information, see [DESIGN.md](./DESIGN.md).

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

Rate limiting protects the login endpoint against brute force attacks by tracking failed login attempts per email address. The system uses email-based tracking (not IP) to prevent VPN/proxy workarounds and automatically resets the counter on successful login.

**Configuration** (via environment variables):
- `RATE_LIMIT_MAX_ATTEMPTS` (default: 5) - Maximum failed attempts allowed
- `RATE_LIMIT_WINDOW_MS` (default: 900000 = 15 minutes) - Time window for counting attempts
- `RATE_LIMIT_BLOCK_DURATION_MS` (default: 3600000 = 1 hour) - Duration of block after max attempts exceeded

When rate limited, the API returns HTTP 429 with a `retryAfter` field indicating seconds until the user can try again.

For detailed implementation information and example flows, see [DESIGN.md](./DESIGN.md#rate-limiting-strategy).

---

## 🔑 Password Reset

The password reset flow allows users to securely reset their passwords using time-limited, one-time-use tokens. Tokens are hashed before storage in the database for security.

**Key Security Features:**
- Token hashing prevents database compromise from exposing valid tokens
- One-time use tokens that expire after 1 hour (configurable)
- User enumeration prevention (always returns success)
- Automatic invalidation of old tokens when new reset is requested

**Endpoints:**
- `POST /api/users/password-reset/request` - Request a password reset token
- `POST /api/users/password-reset/reset` - Reset password using token

For detailed implementation information, example flows, and security considerations, see [DESIGN.md](./DESIGN.md#password-reset-strategy).

---

## 🔐 Password Security

The system uses the **scrypt** algorithm to securely hash passwords before storing them in the database. Each password gets a unique random salt, and the system uses timing-safe comparison to prevent timing attacks.

**Password Requirements:**
- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number

For detailed information about the hashing implementation, security features, and verification process, see [DESIGN.md](./DESIGN.md#password-hashing-strategy).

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
