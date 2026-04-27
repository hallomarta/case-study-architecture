import 'reflect-metadata';

import dotenv from 'dotenv';
dotenv.config();

import { getDataSource } from './typeormconfig';
import { diContainer } from '../inversify.config';
import { TYPES } from './lib';
import { UserService } from './services';
import { UserController } from './controllers';
import { createApp } from './app';

export async function bootstrap() {
    // Validate environment variables
    const requiredEnvVars = ['JWT_SECRET', 'JWT_REFRESH_SECRET'];
    for (const envVar of requiredEnvVars) {
        if (!process.env[envVar]) {
            throw new Error(`Environment variable ${envVar} is missing`);
        }
    }

    if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) {
        throw new Error(
            'JWT_SECRET and JWT_REFRESH_SECRET must be different for security'
        );
    }

    // DB setup — initialise DataSource and bind to DI container
    const dataSource = await getDataSource();
    await dataSource.initialize();

    // Check if TYPES.DB is already bound (useful for tests or multiple calls)
    if (diContainer.isBound(TYPES.DB)) {
        diContainer.rebind(TYPES.DB).toConstantValue(dataSource);
    } else {
        diContainer.bind(TYPES.DB).toConstantValue(dataSource);
    }

    // Resolve UserService from DI container and construct UserController
    const userService = diContainer.get<UserService>(TYPES.UserService);
    const userController = new UserController(userService);

    // Create Express app using factory
    const app = createApp(userController);

    return { app, dataSource };
}

if (require.main === module) {
    bootstrap()
        .then(({ app }) => {
            const PORT = process.env.PORT || 9000;
            app.listen(PORT, () => {
                console.log(`Server listening on port ${PORT}`);
            });
        })
        .catch(err => {
            console.error('Fatal error during startup:');
            console.error(err);
            process.exit(1);
        });
}
