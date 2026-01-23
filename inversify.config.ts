import { Container } from 'inversify';

import './src/lib/base-controller';
import './src/controllers/index';

import {
    UserService,
    UserServiceImpl,
    PasswordManagerService,
    PasswordManagerServiceImpl,
} from './src/services/index';
import { UserRepository, UserRepositoryImpl } from './src/repositories/index';

import { TYPES } from './src/lib/index';

export const diContainer = new Container();

// bind services
diContainer
    .bind<PasswordManagerService>(TYPES.PasswordManagerService)
    .to(PasswordManagerServiceImpl);
diContainer.bind<UserService>(TYPES.UserService).to(UserServiceImpl);

// bind repositories
diContainer.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl);
