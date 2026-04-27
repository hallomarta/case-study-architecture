import { SSMClient, GetParametersCommand } from '@aws-sdk/client-ssm';

import { DataSource, DataSourceOptions } from 'typeorm';
import { User } from './entities/user';

const getParametersFromSSM = async () => {
    try {
        const ssmClient = new SSMClient({ region: 'eu-central-1' });

        const input = {
            Names: [
                'k8s_rds_host',
                'k8s_rds_db_name',
                'k8s_rds_master_username',
                'k8s_rds_master_password',
            ],
            WithDecryption: true,
        };

        const command = new GetParametersCommand(input);

        const response = await ssmClient.send(command);

        const envVars: any = {};

        if (response.Parameters) {
            for (const p of response.Parameters) {
                envVars[p.Name!] = p.Value;
            }
        }

        return envVars;
    } catch (error: any) {
        console.log('Failed to read parameters from SSM with error: ', error);
    }
};

// Configuration for Datasource
export const getDataSource = async (): Promise<DataSource> => {
    let options: DataSourceOptions;

    if (process.env.DATABASE_TYPE === 'sqlite') {
        options = {
            type: 'sqlite',
            database: process.env.DATABASE_NAME || 'database.sqlite',
            entities: [User],
            synchronize: true,
        };
    } else if (process.env.DATABASE_HOST) {
        // Development: read connection params from environment variables
        options = {
            type: 'postgres',
            host: process.env.DATABASE_HOST,
            port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
            database: process.env.DATABASE_NAME,
            username: process.env.DATABASE_USER,
            password: process.env.DATABASE_PASSWORD,
            entities: [User],
            synchronize: true,
        };
    } else {
        // Production: fall back to SSM parameters
        const ssmParams = await getParametersFromSSM();

        options = {
            type: 'postgres',
            host: ssmParams?.['k8s_rds_host'],
            database: ssmParams?.['k8s_rds_db_name'],
            username: ssmParams?.['k8s_rds_master_username'],
            password: ssmParams?.['k8s_rds_master_password'],
            entities: [User],
            synchronize: false,
        };
    }

    return new DataSource(options);
};
