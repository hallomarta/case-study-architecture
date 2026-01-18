# API Usage Guide

This guide provides step-by-step instructions for using all the implemented features of the User Authentication Service.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Environment Setup](#environment-setup)
3. [Starting the Server](#starting-the-server)
4. [API Endpoints](#api-endpoints)
   - [User Registration](#1-user-registration)
   - [User Authentication](#2-user-authentication)
   - [Get User Profile](#3-get-user-profile)
   - [Update User Profile](#4-update-user-profile)
5. [Testing Examples](#testing-examples)

---

## Prerequisites

- Node.js 18+ installed
- PostgreSQL installed and running
- Yarn package manager installed
- Database set up (run `yarn setup:db` if not already done)

---

## Environment Setup

1. **Copy the example environment file:**
   ```bash
   cp env.example .env
   ```

2. **Edit `.env` file with your configuration:**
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
   RATE_LIMIT_MAX_ATTEMPTS=5
   RATE_LIMIT_WINDOW_MS=900000
   RATE_LIMIT_BLOCK_DURATION_MS=3600000
   PASSWORD_RESET_SECRET=your_password_reset_secret_key
   PASSWORD_RESET_TOKEN_EXPIRES_IN=1h
   ```

3. **Set up the database:**
   ```bash
   yarn setup:db
   ```

4. **Install dependencies (if not already done):**
   ```bash
   yarn install
   ```

---

## Starting the Server

**Option 1: Development mode (with auto-reload):**
```bash
yarn dev
```

**Option 2: Production mode:**
```bash
yarn build
yarn start
```

The server will start on port 9000 (or your configured PORT) and you should see:
```
Server listening on port 9000
```

**Base URL:** `http://localhost:9000/api`

---

## API Endpoints

### 1. User Registration

**Endpoint:** `POST /api/users/register`

**Description:** Register a new user account.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123",
  "firstName": "John",
  "lastName": "Doe"
}
```

**Validation Rules:**
- `email`: Required, must be valid email format, must be unique
- `password`: Required, minimum 8 characters, must contain:
  - At least one uppercase letter (A-Z)
  - At least one lowercase letter (a-z)
  - At least one number (0-9)
- `firstName`: Required, string, 1-100 characters
- `lastName`: Required, string, 1-100 characters

**Example using curl:**
```bash
curl -X POST http://localhost:9000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john.doe@example.com",
    "password": "SecurePass123",
    "firstName": "John",
    "lastName": "Doe"
  }'
```

**Success Response (201 Created):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "john.doe@example.com",
  "firstName": "John",
  "lastName": "Doe",
  "createdAt": "2024-01-15T10:30:00.000Z",
  "updatedAt": "2024-01-15T10:30:00.000Z"
}
```

**Error Responses:**
- `400 Bad Request`: Validation error (invalid email, weak password, missing fields)
- `409 Conflict`: Email already exists

---

### 2. User Authentication

**Endpoint:** `POST /api/users/login`

**Description:** Authenticate a user and receive JWT access and refresh tokens.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123"
}
```

**Example using curl:**
```bash
curl -X POST http://localhost:9000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john.doe@example.com",
    "password": "SecurePass123"
  }'
```

**Success Response (200 OK):**
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Save tokens for authenticated requests:**
```bash
# Save the tokens (replace with actual tokens from response)
export ACCESS_TOKEN="your-access-token-here"
export REFRESH_TOKEN="your-refresh-token-here"
```

**Error Responses:**
- `400 Bad Request`: Missing or invalid email/password format
- `401 Unauthorized`: Invalid credentials
- `429 Too Many Requests`: Too many failed login attempts (rate limited)

**Note:** After 5 failed login attempts, the account will be temporarily blocked.

---

### 3. Get User Profile

**Endpoint:** `GET /api/users/profile`

**Description:** Retrieve the authenticated user's profile information.

**Authentication:** Required (Bearer token)

**Example using curl:**
```bash
curl -X GET http://localhost:9000/api/users/profile \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

**Success Response (200 OK):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "john.doe@example.com",
  "firstName": "John",
  "lastName": "Doe",
  "createdAt": "2024-01-15T10:30:00.000Z",
  "updatedAt": "2024-01-15T10:30:00.000Z"
}
```

**Error Responses:**
- `401 Unauthorized`: Missing or invalid token
- `404 Not Found`: User not found (should not happen if token is valid)

---

### 4. Update User Profile

**Endpoint:** `PUT /api/users/profile`

**Description:** Update the authenticated user's profile (firstName and/or lastName).

**Authentication:** Required (Bearer token)

**Request Body:**
```json
{
  "firstName": "Jane",
  "lastName": "Smith"
}
```

**Note:** You can update `firstName` only, `lastName` only, or both. At least one field must be provided.

**Example using curl:**
```bash
curl -X PUT http://localhost:9000/api/users/profile \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Jane",
    "lastName": "Smith"
  }'
```

**Success Response (200 OK):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "email": "john.doe@example.com",
  "firstName": "Jane",
  "lastName": "Smith",
  "createdAt": "2024-01-15T10:30:00.000Z",
  "updatedAt": "2024-01-15T11:45:00.000Z"
}
```

**Error Responses:**
- `400 Bad Request`: Validation error (missing fields, invalid format)
- `401 Unauthorized`: Missing or invalid token
- `404 Not Found`: User not found

---

## Testing Examples

### Complete Workflow Example

Here's a complete example of registering, logging in, and accessing protected endpoints:

```bash
# 1. Register a new user
curl -X POST http://localhost:9000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "MySecure123",
    "firstName": "Test",
    "lastName": "User"
  }'

# 2. Login and save tokens
RESPONSE=$(curl -s -X POST http://localhost:9000/api/users/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "MySecure123"
  }')

# Extract tokens (requires jq: sudo apt install jq)
export ACCESS_TOKEN=$(echo $RESPONSE | jq -r '.accessToken')
export REFRESH_TOKEN=$(echo $RESPONSE | jq -r '.refreshToken')

# 3. Get user profile
curl -X GET http://localhost:9000/api/users/profile \
  -H "Authorization: Bearer $ACCESS_TOKEN"

# 4. Update user profile
curl -X PUT http://localhost:9000/api/users/profile \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Updated",
    "lastName": "Name"
  }'
```

### Testing Error Cases

**Test invalid email format:**
```bash
curl -X POST http://localhost:9000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "invalid-email",
    "password": "SecurePass123",
    "firstName": "Test",
    "lastName": "User"
  }'
# Expected: 400 Bad Request
```

**Test weak password:**
```bash
curl -X POST http://localhost:9000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "weak",
    "firstName": "Test",
    "lastName": "User"
  }'
# Expected: 400 Bad Request - Password must be at least 8 characters...
```

**Test duplicate email:**
```bash
# Register first time (should succeed)
curl -X POST http://localhost:9000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "duplicate@example.com",
    "password": "SecurePass123",
    "firstName": "First",
    "lastName": "User"
  }'

# Try to register again with same email
curl -X POST http://localhost:9000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "duplicate@example.com",
    "password": "SecurePass123",
    "firstName": "Second",
    "lastName": "User"
  }'
# Expected: 409 Conflict
```

**Test accessing protected endpoint without token:**
```bash
curl -X GET http://localhost:9000/api/users/profile
# Expected: 401 Unauthorized
```

**Test with invalid token:**
```bash
curl -X GET http://localhost:9000/api/users/profile \
  -H "Authorization: Bearer invalid-token-here"
# Expected: 401 Unauthorized
```

---

## Additional Features

### Refresh Token Endpoint (Bonus)

**Endpoint:** `POST /api/users/refresh`

**Description:** Get a new access token using a valid refresh token.

**Request Body:**
```json
{
  "refreshToken": "your-refresh-token-here"
}
```

**Example:**
```bash
curl -X POST http://localhost:9000/api/users/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "'$REFRESH_TOKEN'"
  }'
```

**Success Response (200 OK):**
```json
{
  "accessToken": "new-access-token-here",
  "refreshToken": "same-refresh-token-here"
}
```

---

## Security Features

1. **Password Hashing:** All passwords are hashed using scrypt before storage
2. **JWT Authentication:** Access tokens are required for protected endpoints
3. **Rate Limiting:** Login attempts are rate-limited to prevent brute force attacks
4. **Input Validation:** All inputs are validated using class-validator
5. **Email Uniqueness:** Email addresses must be unique across all users

---

## Troubleshooting

**Server won't start:**
- Check that PostgreSQL is running: `sudo systemctl status postgresql`
- Verify database credentials in `.env` file
- Ensure database exists: `yarn setup:db`

**401 Unauthorized errors:**
- Verify your access token is valid and not expired
- Check that you're including the `Bearer ` prefix in the Authorization header
- Ensure `JWT_SECRET` in `.env` matches the secret used when the token was issued

**Database connection errors:**
- Verify PostgreSQL is running
- Check database credentials in `.env`
- Ensure the database was created: `yarn setup:db`

**Validation errors:**
- Check that all required fields are provided
- Verify email format is correct
- Ensure password meets requirements (8+ chars, uppercase, lowercase, number)

---

## API Base Path

All endpoints are prefixed with: `/api`

**Full endpoint examples:**
- `http://localhost:9000/api/users/register`
- `http://localhost:9000/api/users/login`
- `http://localhost:9000/api/users/profile`
