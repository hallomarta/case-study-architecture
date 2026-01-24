import { Container } from 'inversify';

import { HealthCheckController } from './src/lib/base-controller';
import { UserController } from './src/controllers/user-controller';
import { AuditEventHandler } from './src/events/handlers/audit-handler';
import {
    AuthMiddleware,
    AuthRateLimiter,
    GlobalErrorFilter,
} from './src/middleware';

import {
    EmailService,
    EmailServiceImpl,
    EventBus,
    EventBusImpl,
    PasswordManagerService,
    PasswordManagerServiceImpl,
    UserService,
    UserServiceImpl,
} from './src/services/index';
import {
    AuditLogRepository,
    AuditLogRepositoryImpl,
    PasswordResetTokenRepository,
    PasswordResetTokenRepositoryImpl,
    RefreshTokenRepository,
    RefreshTokenRepositoryImpl,
    UserRepository,
    UserRepositoryImpl,
} from './src/repositories/index';

import { TYPES } from './src/lib/index';

export const diContainer = new Container();

// bind controllers (required in the new Inversify HTTP framework)
diContainer.bind(HealthCheckController).toSelf().inSingletonScope();
diContainer.bind(UserController).toSelf().inSingletonScope();

// bind services
diContainer
    .bind<PasswordManagerService>(TYPES.PasswordManagerService)
    .to(PasswordManagerServiceImpl);
diContainer
    .bind<EmailService>(TYPES.EmailService)
    .to(EmailServiceImpl)
    .inSingletonScope();
diContainer
    .bind<EventBus>(TYPES.EventBus)
    .to(EventBusImpl)
    .inSingletonScope();
diContainer.bind<UserService>(TYPES.UserService).to(UserServiceImpl);

// bind repositories
diContainer.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl);
diContainer
    .bind<RefreshTokenRepository>(TYPES.RefreshTokenRepository)
    .to(RefreshTokenRepositoryImpl);
diContainer
    .bind<PasswordResetTokenRepository>(TYPES.PasswordResetTokenRepository)
    .to(PasswordResetTokenRepositoryImpl);
diContainer
    .bind<AuditLogRepository>(TYPES.AuditLogRepository)
    .to(AuditLogRepositoryImpl);

// bind event handlers
diContainer.bind(AuditEventHandler).toSelf().inSingletonScope();

// bind error filter for global error handling
diContainer.bind(GlobalErrorFilter).toSelf().inSingletonScope();

// bind middleware
diContainer.bind(TYPES.AuthMiddleware).to(AuthMiddleware).inSingletonScope();
diContainer.bind(TYPES.AuthRateLimiter).to(AuthRateLimiter).inSingletonScope();

// Re-export GlobalErrorFilter for use in index.ts
export { GlobalErrorFilter };

/**
 * Initialize event handlers after DI container is set up and DB is connected.
 * Call this function from the main application startup after database connection.
 */
export function initializeEventHandlers(): void {
    const auditHandler = diContainer.get(AuditEventHandler);
    auditHandler.initialize();
}
