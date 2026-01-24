export const TYPES = {
    DB: Symbol.for('DB'),

    // Services
    UserService: Symbol.for('UserService'),
    PasswordManagerService: Symbol.for('PasswordManagerService'),
    EmailService: Symbol.for('EmailService'),
    EventBus: Symbol.for('EventBus'),

    // Repositories
    UserRepository: Symbol.for('UserRepository'),
    RefreshTokenRepository: Symbol.for('RefreshTokenRepository'),
    PasswordResetTokenRepository: Symbol.for('PasswordResetTokenRepository'),
    AuditLogRepository: Symbol.for('AuditLogRepository'),

    // Middleware
    AuthMiddleware: Symbol.for('AuthMiddleware'),
    AuthRateLimiter: Symbol.for('AuthRateLimiter'),
};
