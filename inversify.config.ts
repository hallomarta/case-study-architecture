import { Container } from 'inversify';

import {
    UserService,
    UserServiceImpl,
    PasswordManagerService,
    PasswordManagerServiceImpl,
    PasswordResetTokenDelivery,
    LogPasswordResetTokenDelivery,
} from './src/services';
import {
    UserRepository,
    UserRepositoryImpl,
    RefreshTokenRepository,
    RefreshTokenRepositoryImpl,
    PasswordResetTokenRepository,
    PasswordResetTokenRepositoryImpl,
} from './src/repositories';

import { TYPES } from './src/lib';

export const diContainer = new Container();

// bind services
diContainer.bind<UserService>(TYPES.UserService).to(UserServiceImpl);
diContainer
    .bind<PasswordManagerService>(TYPES.PasswordManagerService)
    .to(PasswordManagerServiceImpl);
diContainer
    .bind<PasswordResetTokenDelivery>(TYPES.PasswordResetTokenDelivery)
    .to(LogPasswordResetTokenDelivery);

// bind repositories
diContainer.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl);
diContainer
    .bind<RefreshTokenRepository>(TYPES.RefreshTokenRepository)
    .to(RefreshTokenRepositoryImpl);
diContainer
    .bind<PasswordResetTokenRepository>(TYPES.PasswordResetTokenRepository)
    .to(PasswordResetTokenRepositoryImpl);
