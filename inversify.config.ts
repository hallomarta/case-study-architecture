import { Container } from "inversify";

import "./src/controllers";

import { UserService, PasswordManagerService } from "./src/services";
import { RefreshTokenRepository, UserRepository } from "./src/repositories";

import { TYPES } from "./src/lib";

export const diContainer = new Container();

// bind services
diContainer.bind<UserService>(TYPES.UserService).to(UserService);
diContainer
  .bind<PasswordManagerService>(TYPES.PasswordManagerService)
  .to(PasswordManagerService);

// bind repositories
diContainer.bind<UserRepository>(TYPES.UserRepository).to(UserRepository);
diContainer
  .bind<RefreshTokenRepository>(TYPES.RefreshTokenRepository)
  .to(RefreshTokenRepository);
