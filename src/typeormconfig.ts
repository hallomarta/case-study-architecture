import { DataSource } from 'typeorm';
import { AuditLog } from './entities/audit-log';
import { PasswordResetToken } from './entities/password-reset-token';
import { RefreshToken } from './entities/refresh-token';
import { User } from './entities/user';
import { PinoTypeOrmLogger } from './lib/typeorm-logger';
import * as migrations from './migrations';

const isProduction = process.env.NODE_ENV === 'production';

const dataSourceOptions = {
    type: 'postgres' as const,
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5432', 10),
    username: process.env.DATABASE_USER || 'postgres',
    password: process.env.DATABASE_PASSWORD || 'your_password',
    database: process.env.DATABASE_NAME || 'case_study_db',
    entities: [User, RefreshToken, PasswordResetToken, AuditLog],
    migrations: Object.values(migrations),
    migrationsTableName: 'migrations',
    synchronize: false, // Use migrations instead
    logging: !isProduction, // Enable logging in non-production
    logger: new PinoTypeOrmLogger({ logging: !isProduction }),
    migrationsRun: false, // Migrations are run separately (see Dockerfile.dev)
};

let dataSource: DataSource | null = null;

export const getDataSource = async (): Promise<DataSource> => {
    if (!dataSource) {
        dataSource = new DataSource(dataSourceOptions);
    }
    return dataSource;
};
