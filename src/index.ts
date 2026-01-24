import { InversifyExpressHttpAdapter } from '@inversifyjs/http-express';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import 'reflect-metadata';
import swaggerUi from 'swagger-ui-express';
import {
    diContainer,
    GlobalErrorFilter,
    initializeEventHandlers,
} from '../inversify.config';
import { swaggerSpec } from './config/swagger';
import { logger, TYPES } from './lib/index';
import { authMiddleware, errorHandler, notFoundHandler } from './middleware';
import { getDataSource } from './typeormconfig';

dotenv.config();

(async () => {
    try {
        // DB setup
        const dataSource = await getDataSource();
        await dataSource.initialize();
        logger.info('Database connected successfully');
        diContainer.bind(TYPES.DB).toConstantValue(dataSource);

        // Initialize event handlers (for audit logging)
        initializeEventHandlers();
        logger.info('Event handlers initialized');

        // Create app server using the new Inversify HTTP adapter
        const adapter = new InversifyExpressHttpAdapter(diContainer, {
            logger: false, // Disable Inversify's Winston logger, use Pino instead
            useJson: true,
        });

        // Register global error filter to handle all errors properly
        adapter.useGlobalFilters(GlobalErrorFilter);

        const app: express.Application = await adapter.build();

        // Mount routes under /partner-app/api
        const server = express();

        // Trust proxy (for rate limiting behind Traefik/nginx)
        server.set('trust proxy', 1);

        // Security middleware
        server.use(helmet());
        server.use(
            cors({
                origin: process.env.CORS_ORIGIN || '*',
                credentials: true,
            })
        );

        // Home route
        server.get('/', (_req, res) => {
            res.json({ status: 'ok' });
        });

        // Swagger API documentation
        server.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
        server.get('/docs.json', (_req, res) => {
            res.setHeader('Content-Type', 'application/json');
            res.send(swaggerSpec);
        });

        // Rate limiting for auth endpoints (configurable via env)
        const rateLimitWindowMs =
            Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000; // default: 15 minutes
        const rateLimitMax = Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 5; // default: 5 attempts

        const authLimiter = rateLimit({
            windowMs: rateLimitWindowMs,
            max: rateLimitMax,
            message: { error: 'Too many attempts, try again later' },
            skip: () => rateLimitMax === 0, // disable if max is 0
        });

        server.use('/v1/users/login', authLimiter);
        server.use('/v1/users/register', authLimiter);
        server.use('/v1/users/forgot-password', authLimiter);
        server.use('/v1/users/reset-password', authLimiter);

        // Apply auth middleware to protected routes
        server.use('/v1/users/profile', authMiddleware);
        server.use('/v1/users/logout-all', authMiddleware);
        server.use('/v1/users/change-password', authMiddleware);
        server.use('/v1/users/audit-logs', authMiddleware);

        server.use('/v1', app);

        // Error handlers - must be last
        server.use(notFoundHandler);
        server.use(errorHandler);

        const PORT = process.env.PORT || 9000;

        server.listen(PORT, () => {
            logger.info({ port: PORT }, 'Server listening');
        });
    } catch (err) {
        logger.fatal({ err }, 'Failed to start server');
        process.exit(1);
    }
})();
