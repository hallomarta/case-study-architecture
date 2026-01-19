import { Container } from "inversify";

import "./src/lib/base-controller";
import "./src/controllers";

import {
  //   ExampleService,
  //   ExampleServiceImpl,
  UserService,
  UserServiceImpl,
  PasswordManagerService,
  PasswordManagerServiceImpl,
  JwtService,
  JwtServiceImpl,
} from "./src/services";
import {
  UserRepository,
  UserRepositoryImpl,
  RefreshTokenRepository,
  RefreshTokenRepositoryImpl,
} from "./src/repositories";

import { Logger, TYPES } from "./src/lib";
import { AuthMiddleware } from "./src/middleware";

export const diContainer = new Container();

// bind services
// diContainer.bind<ExampleService>(TYPES.ExampleService).to(ExampleServiceImpl);
diContainer.bind<UserService>(TYPES.UserService).to(UserServiceImpl);
diContainer
  .bind<PasswordManagerService>(TYPES.PasswordManagerService)
  .to(PasswordManagerServiceImpl);
diContainer.bind<JwtService>(TYPES.JwtService).to(JwtServiceImpl);

// bind repositories
diContainer.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl);
diContainer
  .bind<RefreshTokenRepository>(TYPES.RefreshTokenRepository)
  .to(RefreshTokenRepositoryImpl);

// bind logger
diContainer.bind<Logger>(TYPES.Logger).to(Logger).inSingletonScope();

// bind middleware
diContainer.bind<AuthMiddleware>(AuthMiddleware).to(AuthMiddleware);
