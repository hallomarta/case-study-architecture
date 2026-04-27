# Implementation Plan

- [x] 1. Align production routes with README
  - [x] 1.1 Change the production user route mount from `/partner-app/api/users` to `/users`
  - [x] 1.2 Verify the app exposes `POST /users/register`, `POST /users/login`, `GET /users/profile`, and `PUT /users/profile`
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

- [ ] 2. Extract reusable Express app construction
  - [ ] 2.1 Create `src/app.ts` with a `createApp(userController: UserController)` factory
  - [ ] 2.2 Move JSON middleware and `/users` route mounting into the app factory
  - [ ] 2.3 Update `src/index.ts` to initialise runtime dependencies, call `createApp`, and then call `listen`
  - [ ] 2.4 Ensure importing `src/app.ts` does not initialise the database or open a network listener
  - _Requirements: 2.1, 2.2, 2.3, 2.4_

- [ ] 3. Replace custom JWT helpers with `jsonwebtoken`
  - [ ] 3.1 Add `jsonwebtoken` and `@types/jsonwebtoken` if missing
  - [ ] 3.2 Update `UserServiceImpl.authenticate` to sign JWTs with `jsonwebtoken`
  - [ ] 3.3 Include `userId` and `email` claims in the signed token
  - [ ] 3.4 Use `JWT_SECRET` and `JWT_EXPIRES_IN`, with a documented fallback expiry
  - [ ] 3.5 Update `authMiddleware` to verify JWTs with `jsonwebtoken`
  - [ ] 3.6 Preserve `401 Unauthorized` for malformed, invalid, or wrong-secret tokens
  - [ ] 3.7 Preserve `401 Token expired` for expired tokens
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

- [ ] 4. Tighten profile update validation
  - [ ] 4.1 Require at least one of `firstName` or `lastName` in `PUT /users/profile`
  - [ ] 4.2 Reject non-string `firstName` values with HTTP 400
  - [ ] 4.3 Reject non-string `lastName` values with HTTP 400
  - [ ] 4.4 Reject empty or whitespace-only `firstName` / `lastName` values with HTTP 400
  - [ ] 4.5 Build update DTOs from only validated `firstName` and `lastName`, ignoring unknown fields
  - [ ] 4.6 Add tests proving invalid profile update payloads do not call the update operation
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

- [ ] 5. Add real integration tests for the README endpoints
  - [ ] 5.1 Build integration tests with Supertest against `createApp`
  - [ ] 5.2 Use a real test `DataSource` and real `UserRepositoryImpl`
  - [ ] 5.3 Use real `UserServiceImpl`, `PasswordManagerServiceImpl`, and `UserController`
  - [ ] 5.4 Cover successful registration and assert the stored password is hashed
  - [ ] 5.5 Cover duplicate registration returning HTTP 409
  - [ ] 5.6 Cover registration validation failures returning HTTP 400
  - [ ] 5.7 Cover successful login returning a JWT signed with `JWT_SECRET`
  - [ ] 5.8 Cover unknown email and wrong password returning the same generic HTTP 401 response
  - [ ] 5.9 Cover authenticated profile retrieval returning the persisted profile
  - [ ] 5.10 Cover authenticated profile update persisting and returning updated values
  - [ ] 5.11 Cover missing, malformed, wrong-secret, and expired JWT failures on protected endpoints
  - [ ] 5.12 Assert the tested endpoint paths are exactly `/users/register`, `/users/login`, `/users/profile`
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10_

- [ ] 6. Update existing tests impacted by route and JWT changes
  - [ ] 6.1 Update controller tests to use `/users` only if they remain in the suite
  - [ ] 6.2 Remove or rewrite tests that duplicate custom JWT signing helpers unnecessarily
  - [ ] 6.3 Fix lint warnings in `src/middleware/auth-middleware.test.ts`
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 5.1, 5.2, 6.3_

- [ ] 7. Verify completion
  - [ ] 7.1 Run `yarn build`
  - [ ] 7.2 Run `yarn test --runInBand`
  - [ ] 7.3 Run `yarn lint`
  - [ ] 7.4 Run coverage and confirm service-level coverage remains at or above 80%
  - [ ] 7.5 Confirm the completion spec's tasks can be checked off without relying on README bonus items
  - _Requirements: 6.1, 6.2, 6.3, 6.4_
