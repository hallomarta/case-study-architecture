import 'reflect-metadata';
import dotenv from 'dotenv';

// Load environment variables BEFORE anything else (12-factor app)
// .env is written by start.sh with the correct DB host for the current environment
dotenv.config({ override: true });

// Validate required environment variables early
const REQUIRED_ENV = ['JWT_SECRET', 'DATABASE_HOST', 'DATABASE_NAME'];
for (const key of REQUIRED_ENV) {
    if (!process.env[key]) {
        console.error(`FATAL: Missing required environment variable ${key}`);
        process.exit(1);
    }
}

import { json } from 'body-parser';
import express from 'express';
import path from 'path';
import helmet from 'helmet';
import { InversifyExpressServer } from 'inversify-express-utils';
import swaggerUi from 'swagger-ui-express';
import rateLimit from 'express-rate-limit';

import { getDataSource } from './typeormconfig';
import { diContainer } from '../inversify.config';
import { TYPES } from './lib';
import { swaggerDocument } from './swagger';

const isDev = process.env.NODE_ENV !== 'production';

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
            // Security headers — relax CSP in dev so test-ui inline scripts work
            expressApp.use(
                helmet({
                    contentSecurityPolicy: isDev ? false : undefined,
                }),
            );

            // Body parser with size limit (HIGH-06)
            expressApp.use(json({ limit: '10kb' }));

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

            // Rate limiting for register endpoint (HIGH-03)
            const registerLimiter = rateLimit({
                windowMs: 60 * 60 * 1000, // 1 hour
                max: 20, // max 20 registrations per IP per hour
                message: {
                    error: 'Too many registration attempts, please try again later',
                },
                standardHeaders: true,
                legacyHeaders: false,
            });
            expressApp.use('/api/users/register', registerLimiter);

            // Swagger / OpenAPI documentation (only in dev)
            if (isDev) {
                expressApp.use(
                    '/api/docs',
                    swaggerUi.serve,
                    swaggerUi.setup(swaggerDocument),
                );

                // Serve Test UI as static files (only in dev)
                expressApp.use(
                    '/test-ui',
                    express.static(path.join(__dirname, '../../test-ui')),
                );
            }

            // CORS — configurable origins (HIGH-01)
            const allowedOrigins = process.env.CORS_ORIGINS
                ? process.env.CORS_ORIGINS.split(',')
                : (isDev ? ['http://localhost:9002'] : []);

            expressApp.use((_req, res, next) => {
                const origin = _req.headers.origin;
                if (origin && allowedOrigins.includes(origin)) {
                    res.header('Access-Control-Allow-Origin', origin);
                } else if (isDev && !origin) {
                    // Allow same-origin requests in dev (no Origin header)
                    res.header('Access-Control-Allow-Origin', '*');
                }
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

        server.listen(Number(PORT), '0.0.0.0', () => {
            console.log(`Server listening on port ${PORT}`);
            if (isDev) {
                console.log(
                    `API docs available at http://localhost:${PORT}/api/docs`,
                );
                console.log(
                    `Test UI available at http://localhost:${PORT}/test-ui`,
                );
            }
        });
    } catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
})();
