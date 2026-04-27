import express, { Express } from 'express';
import { json } from 'body-parser';
import swaggerUi from 'swagger-ui-express';
import { UserController } from './controllers/user-controller';
import { swaggerSpec } from './lib/swagger';

export function createApp(userController: UserController): Express {
    const app = express();

    // Trust proxy if configured (e.g., when behind a load balancer like Nginx or AWS ALB)
    if (process.env.TRUST_PROXY) {
        // Can be 'loopback', 'link-local', 'uniquelocal', a boolean, a string, a number, or an array of those.
        // If it's 'true' or 'false' (string from env), we convert to boolean.
        if (process.env.TRUST_PROXY === 'true') {
            app.set('trust proxy', true);
        } else if (process.env.TRUST_PROXY === 'false') {
            app.set('trust proxy', false);
        } else {
            app.set('trust proxy', process.env.TRUST_PROXY);
        }
    }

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
