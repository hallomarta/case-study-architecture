import { Container } from 'inversify';

import './src/lib/base-controller';
import { UserService, UserServiceImpl } from './src/services/user';
import {
    PasswordManagerService,
    PasswordManagerServiceImpl,
} from './src/services/password-manager';
import {
    RateLimitService,
    RateLimitServiceImpl,
} from './src/services/rate-limit';
import { UserRepository, UserRepositoryImpl } from './src/repositories/user';
import {
    RefreshTokenRepository,
    RefreshTokenRepositoryImpl,
} from './src/repositories/refresh-token';
import {
    LoginAttemptRepository,
    LoginAttemptRepositoryImpl,
} from './src/repositories/login-attempt';
import {
    PasswordResetTokenRepository,
    PasswordResetTokenRepositoryImpl,
} from './src/repositories/password-reset-token';
import { TYPES } from './src/common/types';

export const diContainer = new Container();

diContainer.bind<UserService>(TYPES.UserService).to(UserServiceImpl);
diContainer
    .bind<PasswordManagerService>(TYPES.PasswordManagerService)
    .to(PasswordManagerServiceImpl);
diContainer
    .bind<RateLimitService>(TYPES.RateLimitService)
    .to(RateLimitServiceImpl);
diContainer.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl);
diContainer
    .bind<RefreshTokenRepository>(TYPES.RefreshTokenRepository)
    .to(RefreshTokenRepositoryImpl);
diContainer
    .bind<LoginAttemptRepository>(TYPES.LoginAttemptRepository)
    .to(LoginAttemptRepositoryImpl);
diContainer
    .bind<PasswordResetTokenRepository>(TYPES.PasswordResetTokenRepository)
    .to(PasswordResetTokenRepositoryImpl);
