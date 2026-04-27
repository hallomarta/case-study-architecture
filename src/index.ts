import 'reflect-metadata';

import dotenv from 'dotenv';
dotenv.config();

import { getDataSource } from './typeormconfig';
import { diContainer } from '../inversify.config';
import { TYPES } from './lib';
import { UserService } from './services';
import { UserController } from './controllers';
import { createApp } from './app';

(async () => {
    try {
        // DB setup — initialise DataSource and bind to DI container
        const dataSource = await getDataSource();
        await dataSource.initialize();
        diContainer.bind(TYPES.DB).toConstantValue(dataSource);

        // Resolve UserService from DI container and construct UserController
        const userService = diContainer.get<UserService>(TYPES.UserService);
        const userController = new UserController(userService);

        // Create Express app using factory
        const app = createApp(userController);

        const PORT = process.env.PORT || 9000;

        app.listen(PORT, () => {
            console.log(`Server listening on port ${PORT}`);
        });
    } catch (err) {
        console.error(err);
    }
})();
