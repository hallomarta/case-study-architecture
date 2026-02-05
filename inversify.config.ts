import "reflect-metadata";
import { Container } from "inversify";
// import { DataSource } from 'typeorm';
import { UserRepository } from "./src/repositories/user-repository";
import { TYPES } from "./src/lib/types";
import {
    HelloService,
    PasswordManagerService,
    UserService,
} from "./src/services";

export const diContainer = new Container({ defaultScope: "Singleton" });

// TODO:  In production, we should bind a real DataSource here.
/*
const productionDataSource = createProductionDataSource();
await productionDataSource.initialize();
diContainer.bind<DataSource>(TYPES.DataSource).toConstantValue(productionDataSource);
*/

diContainer.bind<UserRepository>(TYPES.UserRepository).to(UserRepository);
diContainer.bind<UserService>(TYPES.UserService).to(UserService);
diContainer.bind<HelloService>(TYPES.HelloService).to(HelloService);
diContainer
    .bind<PasswordManagerService>(TYPES.PasswordManagerService)
    .to(PasswordManagerService);
