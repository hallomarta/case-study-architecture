import { DataSource } from 'typeorm';
import { User } from '../entities/user';
import { RefreshToken } from '../entities/refresh-token';

/**
 * Create a test database connection
 */
export async function createTestDatabase(): Promise<DataSource> {
    const dataSource = new DataSource({
        type: 'postgres',
        host: process.env.DATABASE_HOST || 'localhost',
        port: parseInt(process.env.DATABASE_PORT || '5432'),
        username: process.env.DATABASE_USER || 'postgres',
        password: process.env.DATABASE_PASSWORD || '',
        database: process.env.DATABASE_NAME || 'case_study_test_db',
        entities: [User, RefreshToken],
        synchronize: true, // Auto-create tables for tests
        dropSchema: true,  // Drop all tables before each test run
        logging: false,
    });

    await dataSource.initialize();
    return dataSource;
}

/**
 * Close database connection
 */
export async function closeTestDatabase(dataSource: DataSource): Promise<void> {
    if (dataSource && dataSource.isInitialized) {
        await dataSource.destroy();
    }
}

/**
 * Clear all data from database (between tests)
 */
export async function clearDatabase(dataSource: DataSource): Promise<void> {
    const entities = dataSource.entityMetadatas;
    
    const queryRunner = dataSource.createQueryRunner();
    try {
        for (const entity of entities) {
            const tableName = entity.tableName;
            await queryRunner.query(`TRUNCATE TABLE "${tableName}" CASCADE;`);
        }
    } finally {
        await queryRunner.release();
    }
}
