# Design Decisions

This document explains the key decisions I made while building the User Authentication Service.

## Architecture Overview

Classic layered architecture was followed that was already set up in the boilerplate:

```
Controller → Service → Repository → Database
```

Each layer has a single responsibility:

- **Controllers:** handle HTTP only
- **Services:** actual business logic
- **Repositories:** database operations

This structure helps the project to be more testable and easier to swap out implementations later when needed.

## Password Hashing

The implementation stores passwords as `salt.hash` format. Each password gets a random 16-byte salt, so even identical passwords produce different hashes.

One thing I made sure to do was use `timingSafeEqual` for comparison instead of regular string equality to prevent timing attacks.

> Timing attack: Attacker try to figure out the password character by character based on how long the comparison takes.

## JWT Strategy

I implemented a dual-token system:

- **Access tokens**: Short-lived (15 min), used for API requests
- **Refresh tokens**: Long-lived (7 days), stored in database, used to get new access tokens

Why two tokens? Access tokens are stateless and fast to verify, but if one gets stolen, we can't revoke it. Refresh tokens let us maintain a list of valid sessions and revoke them when needed (logout, security concerns, etc.).

The refresh tokens are stored in the database with a `revoked` flag. When a user refreshes their token, the old one gets revoked and a new one is issued. This refresh token rotation helps detect token theft, if someone tries to use an already-rotated token, we know something's wrong.

## Input Validation

I used `class-validator` with DTOs for request validation. The validation happens in middleware before the request hits the controller, so invalid requests get rejected early with helpful error messages.

Password requirements:

- Minimum 8 characters
- Maximum 128 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- At least one special character (@.#$!%\*?&)

I went a bit stricter than the requirements asked for (they didn't mention the maximum number of characters or special characters) because it's a common best practice and doesn't hurt user experience much.

## Rate Limiting

I added rate limiting on login and register endpoints to prevent brute force attacks:

- Login: 5 attempts per 15 minutes per IP
- Register: Slightly higher limit (7) since legitimate users might make mistakes

The limits are configurable via environment variables so they can be tuned in production based on actual usage patterns.

## Error Handling

I created custom error classes (like ConflictError, UnauthorizedError, NotFoundError) that get caught by a centralized error middleware. This keeps error handling consistent across the app and makes it easy to return proper HTTP status codes.

Error messages for authentication don't reveal whether the email exists or not. Both "user not found" and "wrong password" return the same "Invalid credentials" message. (user enumeration attacks)

## Logger

I added a logger to keep handling logs consistent and easy to log across the project. Usage can be extended.

## Testing Approach

**Unit tests:** For services with mocked dependencies to test the business logic in isolation and fast.

**Integration tests:** To test the full request/response cycle via spinning up a real PostgreSQL database (via Docker). For issues that unit tests can miss, such as database constraints and middleware interactions.

The test database uses `dropSchema: true` to start fresh each run, and each test cleans up after itself, so tests don't affect each other and can repeat freely.

## Password Reset Flow

Since the requirements said "endpoint structure only", I added the endpoint structure but left the implementation as TODOs. A proper implementation would need:

- Email service integration
- Secure token generation and storage
- Token expiration handling

## Trade-offs

A few things I'd do differently with more time:

1. **Token blacklisting**: Currently, access tokens can't be revoked before expiry. For a production system, I'd add Redis-based token blacklisting.

2. **Refresh token family tracking**: If a refresh token gets reused (possible token theft), we should revoke all tokens in that family. The current implementation just rejects the reused token.

3. **Account lockout**: After N failed login attempts, we should lock the account temporarily, not just rate limit by IP.

4. **Extended audit logging**: Track login attempts, password changes, etc. for security monitoring.

## Testing Options in the Project

```bash
# Run tests (DB should be up and running)
yarn test

# Run unit tests
yarn test:unit

# Run integration tests (DB should be up and running)
yarn test:integration

# Run integration tests (Spins up a separate database container)
yarn test:with-db
```
