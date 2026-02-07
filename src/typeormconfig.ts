import { DataSource } from 'typeorm';
import { User } from './entities';

/**
 * Creates and returns a TypeORM DataSource configured via environment variables.
 * Follows 12-factor app principles: all config comes from the environment.
 */
export const getDataSource = (): DataSource => {
    return new DataSource({
        type: 'postgres',
        host: process.env.DATABASE_HOST || 'localhost',
        port: parseInt(process.env.DATABASE_PORT || '5432', 10),
        database: process.env.DATABASE_NAME || 'case_study_db',
        username: process.env.DATABASE_USER || 'postgres',
        password: process.env.DATABASE_PASSWORD || 'postgres',
        entities: [User],
        synchronize: true, // Auto-create tables in development
        logging: process.env.NODE_ENV !== 'production',
    });
};
