import 'reflect-metadata';

import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import { json } from 'body-parser';

import { getDataSource } from './typeormconfig';
import { diContainer } from '../inversify.config';
import { TYPES } from './lib';
import { UserService } from './services';
import { UserController } from './controllers';

(async () => {
    try {
        // DB setup — initialise DataSource and bind to DI container
        const dataSource = await getDataSource();
        await dataSource.initialize();
        diContainer.bind(TYPES.DB).toConstantValue(dataSource);

        // Resolve UserService from DI container and construct UserController
        const userService = diContainer.get<UserService>(TYPES.UserService);
        const userController = new UserController(userService);

        // Create plain Express app (Inversify is decoupled from Express routing)
        const app = express();
        app.use(json());

        // Mount user router
        app.use('/partner-app/api/users', userController.router);

        const PORT = process.env.PORT || 9000;

        app.listen(PORT, () => {
            console.log(`Server listening on port ${PORT}`);
        });
    } catch (err) {
        console.error(err);
    }
})();
