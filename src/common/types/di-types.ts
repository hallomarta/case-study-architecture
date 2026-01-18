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

  // Repositories
  UserRepository: Symbol.for("UserRepository"),
  RefreshTokenRepository: Symbol.for("RefreshTokenRepository"),
} as const;
