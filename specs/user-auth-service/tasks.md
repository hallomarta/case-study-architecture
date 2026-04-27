# Implementation Plan

- [x] 1. Define TYPES symbols and custom error classes

  - Uncomment and complete `src/lib/types.ts` with `DB`, `UserService`, `PasswordManagerService`, `UserRepository` symbols
  - Create `src/lib/errors.ts` with `BadRequestError`, `ConflictError`, `UnauthorizedError`, `NotFoundError` classes extending a base `AppError`
  - Uncomment `src/lib/index.ts` to re-export `types` and `errors`
  - _Requirements: 8.1_

- [x] 2. Implement the User entity

  - [x] 2.1 Complete `src/entities/user.ts` with all columns (`id`, `email`, `password`, `firstName`, `lastName`, `createdAt`, `updatedAt`) using TypeORM decorators
    - Use `@PrimaryGeneratedColumn('uuid')`, `@Column({ unique: true })`, `@CreateDateColumn`, `@UpdateDateColumn`
    - Uncomment `src/entities/index.ts` export
    - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 3. Implement PasswordManagerService

  - [x] 3.1 Complete `src/services/password-manager-service.ts`
    - Implement `toHash`: generate 32-byte random salt, derive 64-byte key with `crypto.scrypt`, return `<hex-salt>.<hex-hash>`
    - Implement `compare`: split stored hash, re-derive key with stored salt, compare with `timingSafeEqual`
    - _Requirements: 2.1, 2.2, 2.3_
  - [x] 3.2 Write unit tests for PasswordManagerService
    - Verify `toHash` returns the correct format
    - Verify `compare` returns `true` for matching and `false` for non-matching passwords
    - _Requirements: 2.1, 2.2_

- [x] 4. Implement UserRepository

  - [x] 4.1 Complete `src/repositories/user-repository.ts`
    - Define `UserRepository` interface with `findByEmail`, `findById`, `create`, `update`
    - Implement `UserRepositoryImpl` injecting `TYPES.DB` (`DataSource`), using TypeORM `Repository<User>`
    - Uncomment `src/repositories/index.ts` export
    - _Requirements: 1.4, 3.1, 3.2, 3.3, 3.4_

- [x] 5. Implement UserService

  - [x] 5.1 Complete `src/services/user-service.ts`
    - Define `UserService` interface and `RegisterUserDto`, `UpdateProfileDto`, `UserProfileDto` types
    - Implement `register`: validate email format and password strength, check for duplicate email (throw `ConflictError`), hash password, persist via repository, return `UserProfileDto`
    - Implement `authenticate`: look up user by email, compare password (throw `UnauthorizedError` on mismatch), sign and return JWT using `JWT_SECRET` / `JWT_EXPIRES_IN` env vars
    - Implement `getProfile`: fetch by id (throw `NotFoundError` if missing), return `UserProfileDto`
    - Implement `updateProfile`: fetch by id, apply allowed fields, persist, return `UserProfileDto`
    - Uncomment `src/services/index.ts` exports
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 4.1, 4.2, 4.3, 4.4, 6.1, 7.1, 7.2_
  - [x] 5.2 Write unit tests for UserService
    - Mock `UserRepository` and `PasswordManagerService`
    - Cover: successful registration, duplicate email, weak password, successful login, bad credentials, getProfile not found, updateProfile
    - _Requirements: 3.1–3.5, 4.1–4.4, 6.1, 7.1–7.2_

- [x] 6. Implement auth middleware

  - [x] 6.1 Create `src/middleware/auth-middleware.ts`
    - Read `Authorization: Bearer <token>` header, verify with `jsonwebtoken` using `JWT_SECRET`
    - Attach decoded payload to `res.locals.user`; return 401 for missing, malformed, or expired tokens
    - _Requirements: 5.1, 5.2, 5.3_

- [x] 7. Implement UserController and wire routes

  - [x] 7.1 Complete `src/controllers/user-controller.ts`
    - Plain class constructor accepting `UserService`; expose `router: Router`
    - Mount `POST /register`, `POST /login` (public) and `GET /profile`, `PUT /profile` (behind `authMiddleware`)
    - Perform inline input validation; catch `AppError` subclasses and map to correct HTTP status codes; catch unknown errors and return 500
    - Uncomment `src/controllers/index.ts` export
    - _Requirements: 3.1–3.5, 4.1–4.4, 5.1–5.3, 6.1–6.2, 7.1–7.3, 8.2_
  - [x] 7.2 Write integration tests for user endpoints
    - Use Supertest against the full Express app with a test DataSource
    - Cover: register success/duplicate/validation failure, login success/bad credentials, profile get/update with and without valid JWT
    - _Requirements: 3.1–3.5, 4.1–4.4, 6.1–6.2, 7.1–7.3_

- [x] 8. Complete TypeORM config and DI wiring
  - [x] 8.1 Complete `src/typeormconfig.ts` — implement `getDataSource()` reading `DATABASE_*` env vars, registering the `User` entity, `synchronize: true` for dev
    - _Requirements: 8.3_
  - [x] 8.2 Update `inversify.config.ts` — uncomment and bind `PasswordManagerServiceImpl`, `UserRepositoryImpl`, `UserServiceImpl` to their `TYPES` symbols
    - _Requirements: 8.1_
  - [x] 8.3 Update `src/index.ts` — initialise `DataSource`, bind to `TYPES.DB`, resolve `UserService` from container, construct `UserController`, mount its router at `/partner-app/api/users`
    - _Requirements: 8.2, 8.3_
