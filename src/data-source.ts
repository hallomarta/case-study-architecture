import 'reflect-metadata';
import dotenv from 'dotenv';
import { DataSource } from 'typeorm';
import { AuditLog } from './entities/audit-log';
import { PasswordResetToken } from './entities/password-reset-token';
import { RefreshToken } from './entities/refresh-token';
import { User } from './entities/user';

dotenv.config();

/**
 * DataSource for TypeORM CLI (migrations)
 * Usage: yarn migration:generate, yarn migration:run, yarn migration:revert
 */
export const AppDataSource = new DataSource({
    type: 'postgres',
    host: process.env.DATABASE_HOST || 'localhost',
    port: parseInt(process.env.DATABASE_PORT || '5432', 10),
    username: process.env.DATABASE_USER || 'postgres',
    password: process.env.DATABASE_PASSWORD || 'your_password',
    database: process.env.DATABASE_NAME || 'case_study_db',
    entities: [User, RefreshToken, PasswordResetToken, AuditLog],
    migrations: ['src/migrations/*-*.ts'],
    migrationsTableName: 'migrations',
    synchronize: false, // Never use synchronize with migrations
    logging: true,
});
