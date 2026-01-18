import { Container } from 'inversify';

import './src/lib/base-controller';
import './src/controllers';

import { 
    PasswordManagerService, 
    PasswordManagerServiceImpl 
} from './src/services';
import {
    UserRepository,
    UserRepositoryImpl
} from './src/repositories';
import { TYPES } from './src/lib';

export const diContainer = new Container();

diContainer
    .bind<PasswordManagerService>(TYPES.PasswordManagerService)
    .to(PasswordManagerServiceImpl);
diContainer
    .bind<UserRepository>(TYPES.UserRepository)
    .to(UserRepositoryImpl);
