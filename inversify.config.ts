import { Container } from 'inversify';

import {
    UserService,
    UserServiceImpl,
    PasswordManagerService,
    PasswordManagerServiceImpl,
} from './src/services';
import { UserRepository, UserRepositoryImpl } from './src/repositories';

import { TYPES } from './src/lib';

export const diContainer = new Container();

// bind services
diContainer.bind<UserService>(TYPES.UserService).to(UserServiceImpl);
diContainer
    .bind<PasswordManagerService>(TYPES.PasswordManagerService)
    .to(PasswordManagerServiceImpl);

// bind repositories
diContainer.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl);
