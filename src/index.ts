import { InversifyExpressHttpAdapter } from '@inversifyjs/http-express';
import cors from 'cors';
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
import { env, swaggerSpec } from './config';
import { logger, TYPES } from './lib/index';
import { authMiddleware, errorHandler, notFoundHandler } from './middleware';
import { getDataSource } from './typeormconfig';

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
                origin: env.CORS_ORIGIN,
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

        // Rate limiting for auth endpoints
        const authLimiter = rateLimit({
            windowMs: env.RATE_LIMIT_WINDOW_MS,
            max: env.RATE_LIMIT_MAX_REQUESTS,
            message: { error: 'Too many attempts, try again later' },
            skip: () => env.RATE_LIMIT_MAX_REQUESTS === 0, // disable if max is 0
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

        server.listen(env.PORT, () => {
            logger.info({ port: env.PORT }, 'Server listening');
        });
    } catch (err) {
        logger.fatal({ err }, 'Failed to start server');
        process.exit(1);
    }
})();
