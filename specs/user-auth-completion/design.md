# Design Document — User Authentication Completion

## Overview

The existing User Authentication Service already implements the core auth layers. This design completes the remaining README alignment by tightening the production route contract, making app construction testable, replacing custom JWT helpers with `jsonwebtoken`, and adding integration tests that exercise the real data-access path.

The implementation should keep the current plain Express router and Inversify dependency injection approach. The main structural change is to separate Express app creation from process startup so both production and tests use the same routing path.

---

## Route Contract

The production app will mount the user controller at:

```typescript
app.use('/users', userController.router);
```

This makes the public endpoints:

| Method | Path              | Auth   |
| ------ | ----------------- | ------ |
| POST   | `/users/register` | Public |
| POST   | `/users/login`    | Public |
| GET    | `/users/profile`  | JWT    |
| PUT    | `/users/profile`  | JWT    |

The previous `/partner-app/api/users` mount path is removed for this case-study deliverable because it conflicts with `README.md`.

---

## App Factory

Create a small app factory module, for example `src/app.ts`.

```typescript
import express from 'express';
import { json } from 'body-parser';
import { UserController } from './controllers';

export function createApp(userController: UserController) {
  const app = express();
  app.use(json());
  app.use('/users', userController.router);
  return app;
}
```

`src/index.ts` remains responsible for runtime-only concerns:

1. Load environment variables.
2. Initialise the TypeORM `DataSource`.
3. Bind `TYPES.DB` in the DI container.
4. Resolve `UserService`.
5. Construct `UserController`.
6. Call `createApp(userController)`.
7. Start listening on `PORT`.

This keeps tests from importing a module that immediately opens a network listener.

---

## Integration Test Wiring

The integration tests should use the same app factory and real implementation classes:

```typescript
const dataSource = new DataSource({
  type: 'sqlite',
  database: ':memory:',
  dropSchema: true,
  synchronize: true,
  entities: [User],
});

await dataSource.initialize();

const container = new Container();
container.bind(TYPES.DB).toConstantValue(dataSource);
container.bind(TYPES.UserRepository).to(UserRepositoryImpl);
container.bind(TYPES.PasswordManagerService).to(PasswordManagerServiceImpl);
container.bind(TYPES.UserService).to(UserServiceImpl);

const userService = container.get<UserService>(TYPES.UserService);
const app = createApp(new UserController(userService));
```

If the existing dependency set does not support SQLite cleanly, use a dedicated test Postgres database instead. The important part is that integration tests exercise `UserRepositoryImpl` and TypeORM, not a mocked repository.

Test setup should clear the user table between tests and destroy the `DataSource` after the suite.

---

## JWT Handling

Add `jsonwebtoken` and its type definitions if they are not already installed:

```bash
yarn add jsonwebtoken
yarn add -D @types/jsonwebtoken
```

### Signing

`UserServiceImpl.authenticate` signs tokens through `jwt.sign`.

```typescript
jwt.sign({ userId: user.id, email: user.email }, jwtSecret, {
  expiresIn: process.env.JWT_EXPIRES_IN ?? '1h',
});
```

If `JWT_SECRET` is missing, keep failing closed. The current behavior of surfacing a server error during login is acceptable unless a later refinement spec defines environment validation.

### Verification

`authMiddleware` verifies tokens through `jwt.verify`.

Expected middleware behavior:

- Missing or non-Bearer header: `401 { "error": "Unauthorized" }`
- Invalid signature or malformed token: `401 { "error": "Unauthorized" }`
- Expired token: `401 { "error": "Token expired" }`
- Valid token: attach `{ userId, email }` to `res.locals.user` and call `next`

---

## Profile Update Validation

Validation remains in the controller to match the current codebase pattern.

`PUT /users/profile` should:

1. Require at least one of `firstName` or `lastName`.
2. If `firstName` is provided, require `typeof firstName === 'string' && firstName.trim().length > 0`.
3. If `lastName` is provided, require `typeof lastName === 'string' && lastName.trim().length > 0`.
4. Build `updateData` only from validated `firstName` and `lastName`.
5. Ignore unknown fields by not copying them into `updateData`.

This prevents non-string values from reaching the repository while keeping the endpoint narrow and predictable.

---

## Test Plan

### Unit Tests

Keep existing unit tests for:

- `PasswordManagerService`
- `UserService`
- `authMiddleware`

Update JWT-related tests to verify `jsonwebtoken` behavior rather than custom helper behavior.

### Integration Tests

Replace or supplement the mocked controller integration test with a real app integration test using:

- `createApp`
- `UserController`
- `UserServiceImpl`
- `PasswordManagerServiceImpl`
- `UserRepositoryImpl`
- test `DataSource`

The tests should cover:

- `POST /users/register`
- `POST /users/login`
- `GET /users/profile`
- `PUT /users/profile`
- missing, malformed, wrong-secret, and expired JWT failures
- route mount path exactly matching `/users`

### Verification

Run:

```bash
yarn build
yarn test --runInBand
yarn lint
```
