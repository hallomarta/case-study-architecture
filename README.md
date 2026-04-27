# 🚀 Senior Full Stack Engineer Case Study

## User Authentication Service

Welcome to the marta Senior Full Stack Engineer technical case study. This repository contains a boilerplate microservice architecture that you will use to implement a **User Authentication Service**.

---

## 📋 Overview

Your task is to build a fully functional user authentication service using the provided boilerplate. The service should handle user registration, authentication, and basic user management operations.

### Time Expectation

- **Estimated time:** 3-4 hours
- Focus on code quality over feature completeness

### 📚 API Documentation

Once the server is running, you can access the interactive API documentation (Swagger UI) at:
`http://localhost:9000/docs`

The raw OpenAPI JSON is available at:
`http://localhost:9000/openapi.json`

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
- **Framework:** Express.js with plain Router composition
- **Database:** PostgreSQL with TypeORM
- **DI Container:** Inversify for services, repositories, and shared dependencies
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

### Docker Compose (Alternative)

If you have Docker installed, you can start the infrastructure (Postgres) or the entire application using Docker Compose.

```bash
# Start only the database
docker compose up -d postgres

# Start the entire application and database
docker compose up --build
```

The database will be available at `localhost:5432` and the app at `localhost:9000`.

**Environment Isolation:**

Docker Compose is configured with its own defaults to avoid conflicts with local development (e.g., when using SQLite). It uses `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` variables, which default to safe values if not present in your `.env`.

If you need to override these for Docker specifically, you can create a `.env.compose` file (based on `env.compose.example`) and run:

```bash
docker compose --env-file .env.compose up
```

To stop the infrastructure:

```bash
docker compose down
```

To clean up volumes:

```bash
docker compose down -v
```

### Environment Variables

Create a `.env` file with the following variables:

```env
PORT=9000
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_NAME=case_study_db
DATABASE_USER=postgres
DATABASE_PASSWORD=your_password
JWT_SECRET=your_super_secret_jwt_key_change_in_production
JWT_EXPIRES_IN=24h
JWT_REFRESH_SECRET=your_refresh_token_secret
JWT_REFRESH_EXPIRES_IN=7d

# Rate Limiting
LOGIN_RATE_LIMIT_WINDOW_MS=900000
LOGIN_RATE_LIMIT_MAX_ATTEMPTS=10

# Proxy Configuration
# Set to 'true', 'false', or a specific proxy IP/subnet if behind a load balancer
TRUST_PROXY=false
```

### Database Synchronization

For PostgreSQL, the application defaults to `synchronize: false` to prevent accidental schema changes in production-like environments.

To enable automatic schema synchronization during local development:

- Set `DATABASE_SYNCHRONIZE=true` in your `.env` or `.env.compose` file.

When using SQLite (the default for local development if not configured otherwise), `synchronize` is always `true` to keep the development and testing experience seamless.

### Verification

To run a complete verification of the project (format check, lint, build, and tests with coverage), use the following command:

```bash
yarn verify
```

Individual verification commands:

```bash
# Run tests with coverage
yarn test:coverage

# Check formatting
yarn format:check

# Run linter
yarn lint

# Verify Docker Compose configuration
yarn compose:config
```

### Running Tests

```bash
# Run all tests
yarn test

# Run tests in watch mode
yarn test:watch
```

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

- [x] Implement refresh token mechanism
- [x] Add rate limiting for login attempts
- [x] Implement password reset flow (minimally functional with delivery abstraction)
- [x] Add request validation using class-validator
- [x] Docker Compose setup for local development
- [x] API documentation with Swagger/OpenAPI

### API Documentation

Interactive Swagger UI is available at `/docs` and the raw OpenAPI JSON specification is available at `/openapi.json`. These are automatically generated based on the implementation.

### Password Reset Delivery

The password reset flow is hardened and minimally functional. When a reset is requested, a secure token is generated, hashed before storage, and passed to a `PasswordResetTokenDelivery` abstraction.

**Development-only Implementation:**
For demonstration and testing purposes, the `LogPasswordResetTokenDelivery` implementation logs the token to the console. This allows developers to test the full flow without needing a real mail server.

In a production environment (detected via `NODE_ENV=production`), plaintext tokens are **never** logged to the console, and this service would be replaced with a real email provider implementation.

### Request Validation

Request validation is implemented using `class-validator` and `class-transformer` via a custom middleware.

**Error Response Format (HTTP 400):**

```json
{
  "error": "Short error message",
  "details": ["List of all validation errors"]
}
```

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

## ❓ Questions?

If you have any questions about the requirements or need clarification, please reach out to your hiring contact.

**Good luck! We're excited to see your solution.** 🎉
