import { SSMClient, GetParametersCommand } from '@aws-sdk/client-ssm';
import { DataSource, DataSourceOptions } from 'typeorm';
import { User, RefreshToken, PasswordResetToken } from './entities';
import * as migrations from './migrations';

interface SsmParams {
    k8s_rds_host: string;
    k8s_rds_db_name: string;
    k8s_rds_master_username: string;
    k8s_rds_master_password: string;
}

const getParametersFromSSM = async (): Promise<SsmParams> => {
    try {
        const ssmClient = new SSMClient({ region: 'eu-central-1' });

        const parameterNames = [
            'k8s_rds_host',
            'k8s_rds_db_name',
            'k8s_rds_master_username',
            'k8s_rds_master_password',
        ];

        const input = {
            Names: parameterNames,
            WithDecryption: true,
        };

        const command = new GetParametersCommand(input);

        const response = await ssmClient.send(command);

        const ssmParams: Partial<SsmParams> = {};

        if (response.Parameters) {
            for (const p of response.Parameters) {
                if (p.Name) {
                    ssmParams[p.Name as keyof SsmParams] = p.Value;
                }
            }
        }

        const missing = parameterNames.filter(
            name => !ssmParams[name as keyof SsmParams]
        );
        if (missing.length > 0) {
            throw new Error(
                `Missing required SSM parameters: ${missing.join(', ')}`
            );
        }

        return ssmParams as SsmParams;
    } catch (error: unknown) {
        throw new Error(
            `Failed to read parameters from SSM: ${
                error instanceof Error ? error.message : String(error)
            }`
        );
    }
};

// Configuration for Datasource
export const getDataSource = async (): Promise<DataSource> => {
    let options: DataSourceOptions;

    if (process.env.DATABASE_TYPE === 'sqlite') {
        const database = process.env.DATABASE_NAME || 'database.sqlite';
        if (!database) {
            throw new Error('DATABASE_NAME is required for sqlite');
        }
        options = {
            type: 'sqlite',
            database,
            entities: [User, RefreshToken, PasswordResetToken],
            synchronize: true,
        };
    } else if (process.env.DATABASE_HOST) {
        // Development: read connection params from environment variables
        const host = process.env.DATABASE_HOST;
        const database = process.env.DATABASE_NAME;
        const username = process.env.DATABASE_USER;
        const password = process.env.DATABASE_PASSWORD;

        if (!host || !database || !username || !password) {
            const missing: string[] = [];
            if (!host) missing.push('DATABASE_HOST');
            if (!database) missing.push('DATABASE_NAME');
            if (!username) missing.push('DATABASE_USER');
            if (!password) missing.push('DATABASE_PASSWORD');
            throw new Error(
                `Missing required database configuration: ${missing.join(', ')}`
            );
        }

        options = {
            type: 'postgres',
            host,
            port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
            database,
            username,
            password,
            entities: [User, RefreshToken, PasswordResetToken],
            synchronize: process.env.DATABASE_SYNCHRONIZE === 'true',
            migrations: Object.values(migrations),
            migrationsRun: process.env.DATABASE_SYNCHRONIZE !== 'true',
        };
    } else {
        // Production: fall back to SSM parameters
        const ssmParams = await getParametersFromSSM();

        options = {
            type: 'postgres',
            host: ssmParams.k8s_rds_host,
            database: ssmParams.k8s_rds_db_name,
            username: ssmParams.k8s_rds_master_username,
            password: ssmParams.k8s_rds_master_password,
            entities: [User, RefreshToken, PasswordResetToken],
            synchronize: process.env.DATABASE_SYNCHRONIZE === 'true',
            migrations: Object.values(migrations),
            migrationsRun: process.env.DATABASE_SYNCHRONIZE !== 'true',
        };
    }

    return new DataSource(options);
};
