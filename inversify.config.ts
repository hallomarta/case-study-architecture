import { Container } from 'inversify';

import './src/lib/base-controller';
import { UserService, UserServiceImpl } from './src/services/user';
import {
    PasswordManagerService,
    PasswordManagerServiceImpl,
} from './src/services/password-manager-service';
import { UserRepository, UserRepositoryImpl } from './src/repositories/user';
import { TYPES } from './src/common/types';

export const diContainer = new Container();

diContainer.bind<UserService>(TYPES.UserService).to(UserServiceImpl);
diContainer
    .bind<PasswordManagerService>(TYPES.PasswordManagerService)
    .to(PasswordManagerServiceImpl);
diContainer.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl);
