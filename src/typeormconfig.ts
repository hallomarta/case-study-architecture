import { DataSource } from 'typeorm';
import {User} from './entities/user';
import {RefreshToken} from './entities/refresh-token';

export const getDataSource = async (): Promise<DataSource> => {
    const dataSource = new DataSource({
        type: 'postgres',
        host: process.env.DATABASE_HOST || 'localhost',
        port: parseInt(process.env.DATABASE_PORT || '5432'),
        username: process.env.DATABASE_USER || 'postgres',
        password: process.env.DATABASE_PASSWORD || '',
        database: process.env.DATABASE_NAME || 'case_study_db',
        entities: [User, RefreshToken],
        synchronize: true,
        logging: false,
    });

    return dataSource;
};
