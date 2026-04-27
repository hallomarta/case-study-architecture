import express, { Express } from 'express';
import { json } from 'body-parser';
import swaggerUi from 'swagger-ui-express';
import { UserController } from './controllers/user-controller';
import { swaggerSpec } from './lib/swagger';

export function createApp(userController: UserController): Express {
    const app = express();
    app.use(json());

    // Swagger UI
    app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
    app.get('/openapi.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.send(swaggerSpec);
    });

    // Mount user router
    app.use('/users', userController.router);

    return app;
}
