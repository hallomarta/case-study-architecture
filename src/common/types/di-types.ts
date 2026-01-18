/**
 * Centralized dependency injection type symbols
 * Used for Inversify container bindings
 */
export const TYPES = {
  // Infrastructure
  DB: Symbol.for("DB"),
  producer: Symbol.for("producer"),

  // Services
  ExampleService: Symbol.for("ExampleService"),
  UserService: Symbol.for("UserService"),
  PasswordManagerService: Symbol.for("PasswordManagerService"),
  RateLimitService: Symbol.for("RateLimitService"),

  // Repositories
  UserRepository: Symbol.for("UserRepository"),
  RefreshTokenRepository: Symbol.for("RefreshTokenRepository"),
  LoginAttemptRepository: Symbol.for("LoginAttemptRepository"),
  PasswordResetTokenRepository: Symbol.for("PasswordResetTokenRepository"),
} as const;
