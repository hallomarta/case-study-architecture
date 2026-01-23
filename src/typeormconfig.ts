import { DataSource } from 'typeorm';
import { RefreshToken } from './entities/refresh-token';
import { User } from './entities/user';

const dataSourceOptions = {
    type: 'postgres' as const,
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5432', 10),
    username: process.env.DATABASE_USER || 'postgres',
    password: process.env.DATABASE_PASSWORD || 'your_password',
    database: process.env.DATABASE_NAME || 'case_study_db',
    entities: [User, RefreshToken],
    migrations: ['dist/src/migrations/*.js'],
    migrationsTableName: 'migrations',
    synchronize: false, // Use migrations instead
    logging: process.env.NODE_ENV !== 'production',
    migrationsRun: true, // Auto-run pending migrations on startup
};

let dataSource: DataSource | null = null;

export const getDataSource = async (): Promise<DataSource> => {
    if (!dataSource) {
        dataSource = new DataSource(dataSourceOptions);
    }
    return dataSource;
};
