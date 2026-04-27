import express, { Express } from 'express';
import { json } from 'body-parser';
import { UserController } from './controllers/user-controller';

export function createApp(userController: UserController): Express {
    const app = express();
    app.use(json());

    // Mount user router
    app.use('/users', userController.router);

    return app;
}
