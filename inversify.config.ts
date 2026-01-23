import { Container } from 'inversify';

import { HealthCheckController } from './src/lib/base-controller';
import { UserController } from './src/controllers/user-controller';

import {
    UserService,
    UserServiceImpl,
    PasswordManagerService,
    PasswordManagerServiceImpl,
} from './src/services/index';
import {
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
diContainer.bind<UserService>(TYPES.UserService).to(UserServiceImpl);

// bind repositories
diContainer.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl);
diContainer
    .bind<RefreshTokenRepository>(TYPES.RefreshTokenRepository)
    .to(RefreshTokenRepositoryImpl);
