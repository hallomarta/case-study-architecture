import { DataSource } from 'typeorm';
import { env, isProduction } from './config';
import { AuditLog } from './entities/audit-log';
import { PasswordResetToken } from './entities/password-reset-token';
import { RefreshToken } from './entities/refresh-token';
import { User } from './entities/user';
import { PinoTypeOrmLogger } from './lib/typeorm-logger';
import * as migrations from './migrations';

const dataSourceOptions = {
    type: 'postgres' as const,
    host: env.DATABASE_HOST,
    port: env.DATABASE_PORT,
    username: env.DATABASE_USER,
    password: env.DATABASE_PASSWORD,
    database: env.DATABASE_NAME,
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
