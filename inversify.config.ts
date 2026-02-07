import { Container } from 'inversify';

import './src/lib/base-controller';
import './src/controllers';

import {
    UserService,
    UserServiceImpl,
    PasswordManagerService,
    PasswordManagerServiceImpl,
} from './src/services';
import { UserRepository, UserRepositoryImpl } from './src/repositories';

import { TYPES } from './src/lib';

export const diContainer = new Container();

// Bind services
diContainer.bind<UserService>(TYPES.UserService).to(UserServiceImpl);
diContainer
    .bind<PasswordManagerService>(TYPES.PasswordManagerService)
    .to(PasswordManagerServiceImpl);

// Bind repositories
diContainer.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl);
