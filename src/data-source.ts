import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { env } from './config';
import { AuditLog } from './entities/audit-log';
import { PasswordResetToken } from './entities/password-reset-token';
import { RefreshToken } from './entities/refresh-token';
import { User } from './entities/user';

/**
 * DataSource for TypeORM CLI (migrations)
 * Usage: yarn migration:generate, yarn migration:run, yarn migration:revert
 */
export const AppDataSource = new DataSource({
    type: 'postgres',
    host: env.DATABASE_HOST,
    port: env.DATABASE_PORT,
    username: env.DATABASE_USER,
    password: env.DATABASE_PASSWORD,
    database: env.DATABASE_NAME,
    entities: [User, RefreshToken, PasswordResetToken, AuditLog],
    migrations: ['src/migrations/*-*.ts'],
    migrationsTableName: 'migrations',
    synchronize: false, // Never use synchronize with migrations
    logging: true,
});
