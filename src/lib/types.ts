export const TYPES = {
    DB: Symbol.for('DB'),

    // Services
    UserService: Symbol.for('UserService'),
    PasswordManagerService: Symbol.for('PasswordManagerService'),
    EmailService: Symbol.for('EmailService'),

    // Repositories
    UserRepository: Symbol.for('UserRepository'),
    RefreshTokenRepository: Symbol.for('RefreshTokenRepository'),
    PasswordResetTokenRepository: Symbol.for('PasswordResetTokenRepository'),
};
