import { Container } from 'inversify';

import './src/lib/base-controller';
import './src/controllers';

import { 
    PasswordManagerService, 
    PasswordManagerServiceImpl,
    UserService,
    UserServiceImpl,
    JwtService,
    JwtServiceImpl,
} from './src/services';

import {
    UserRepository,
    UserRepositoryImpl,
    TokenRepository,
    TokenRepositoryImpl
} from './src/repositories';

import { AuthMiddleware } from './src/middleware/auth';

import { TYPES } from './src/lib';

export const diContainer = new Container();

diContainer
    .bind<PasswordManagerService>(TYPES.PasswordManagerService)
    .to(PasswordManagerServiceImpl);

diContainer
    .bind<UserRepository>(TYPES.UserRepository)
    .to(UserRepositoryImpl);

diContainer
    .bind<UserService>(TYPES.UserService)
    .to(UserServiceImpl);

diContainer
    .bind<JwtService>(TYPES.JwtService)
    .to(JwtServiceImpl);

diContainer
    .bind<TokenRepository>(TYPES.TokenRepository)
    .to(TokenRepositoryImpl);

diContainer.bind<AuthMiddleware>(TYPES.AuthMiddleware).to(AuthMiddleware);
