import 'reflect-metadata';
import { InversifyExpressHttpAdapter } from '@inversifyjs/http-express';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { diContainer } from '../inversify.config';
import { TYPES } from './lib/index';
import { authMiddleware } from './middleware/auth.middleware';
import { getDataSource } from './typeormconfig';

dotenv.config();

(async () => {
    try {
        // DB setup
        const dataSource = await getDataSource();
        await dataSource.initialize();
        console.log('Database connected successfully');
        diContainer.bind(TYPES.DB).toConstantValue(dataSource);

        // Create app server using the new Inversify HTTP adapter
        const adapter = new InversifyExpressHttpAdapter(diContainer, {
            logger: true,
            useJson: true,
        });

        const app: express.Application = await adapter.build();

        // Mount routes under /partner-app/api
        const server = express();

        // Security middleware
        server.use(helmet());
        server.use(
            cors({
                origin: process.env.CORS_ORIGIN || '*',
                credentials: true,
            })
        );

        // Rate limiting for auth endpoints
        const authLimiter = rateLimit({
            windowMs: 15 * 60 * 1000, // 15 minutes
            max: 5, // 5 attempts
            message: { error: 'Too many attempts, try again later' },
        });

        server.use('/partner-app/api/users/login', authLimiter);
        server.use('/partner-app/api/users/register', authLimiter);

        // Apply auth middleware to protected routes
        server.use('/partner-app/api/users/profile', authMiddleware);

        server.use('/partner-app/api', app);

        const PORT = process.env.PORT || 9000;

        server.listen(PORT, () => {
            console.log(`Server listening on port ${PORT}`);
        });
    } catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
})();
