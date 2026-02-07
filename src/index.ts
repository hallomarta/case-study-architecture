import 'reflect-metadata';
import dotenv from 'dotenv';

// Load environment variables BEFORE anything else (12-factor app)
dotenv.config();

import { json } from 'body-parser';
import express from 'express';
import path from 'path';
import { InversifyExpressServer } from 'inversify-express-utils';
import swaggerUi from 'swagger-ui-express';
import rateLimit from 'express-rate-limit';

import { getDataSource } from './typeormconfig';
import { diContainer } from '../inversify.config';
import { TYPES } from './lib';
import { swaggerDocument } from './swagger';

(async () => {
    try {
        // DB setup
        const dataSource = getDataSource();
        await dataSource.initialize();
        console.log('Database connection established');
        diContainer.bind(TYPES.DB).toConstantValue(dataSource);

        // Create app server
        const app = new InversifyExpressServer(diContainer, null, {
            rootPath: '/api',
        });

        app.setConfig(expressApp => {
            expressApp.use(json());

            // Rate limiting for login endpoint
            const loginLimiter = rateLimit({
                windowMs: 15 * 60 * 1000, // 15 minutes
                max: 10, // max 10 login attempts per window
                message: {
                    error: 'Too many login attempts, please try again later',
                },
                standardHeaders: true,
                legacyHeaders: false,
            });
            expressApp.use('/api/users/login', loginLimiter);

            // Swagger / OpenAPI documentation
            expressApp.use(
                '/api/docs',
                swaggerUi.serve,
                swaggerUi.setup(swaggerDocument),
            );

            // Serve Test UI as static files
            expressApp.use(
                '/test-ui',
                express.static(path.join(__dirname, '../../test-ui')),
            );

            // CORS for local development
            expressApp.use((_req, res, next) => {
                res.header('Access-Control-Allow-Origin', '*');
                res.header(
                    'Access-Control-Allow-Headers',
                    'Origin, X-Requested-With, Content-Type, Accept, Authorization',
                );
                res.header(
                    'Access-Control-Allow-Methods',
                    'GET, POST, PUT, DELETE, OPTIONS',
                );
                if (_req.method === 'OPTIONS') {
                    return res.sendStatus(200);
                }
                next();
            });
        });

        const server = app.build();
        const PORT = process.env.PORT || 9000;

        server.listen(PORT, () => {
            console.log(`Server listening on port ${PORT}`);
            console.log(
                `API docs available at http://localhost:${PORT}/api/docs`,
            );
            console.log(
                `Test UI available at http://localhost:${PORT}/test-ui`,
            );
        });
    } catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
})();
