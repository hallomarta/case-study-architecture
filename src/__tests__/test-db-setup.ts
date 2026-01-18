import { DataSource } from 'typeorm';
import { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import { User } from '../entities/user';

let testDataSource: DataSource | null = null;

/**
 * Creates and returns a test DataSource configured from environment variables
 * Reuses the same DataSource instance if it already exists
 */
export async function getTestDataSource(): Promise<DataSource> {
    if (testDataSource && testDataSource.isInitialized) {
        return testDataSource;
    }

    const connectionOptions: PostgresConnectionOptions = {
        type: 'postgres',
        host: process.env.DATABASE_HOST || 'localhost',
        port: parseInt(process.env.DATABASE_PORT || '5432', 10),
        username: process.env.DATABASE_USER || 'postgres',
        password: process.env.DATABASE_PASSWORD || '',
        database: process.env.DATABASE_NAME || 'case_study_db',
        entities: [User],
        synchronize: true, // Auto-sync schema in tests for convenience
        logging: false, // Disable logging in tests
    };

    testDataSource = new DataSource(connectionOptions);

    if (!testDataSource.isInitialized) {
        await testDataSource.initialize();
    }

    return testDataSource;
}

/**
 * Cleans the database by truncating the users table
 * This ensures each test starts with a clean state
 */
export async function cleanDatabase(dataSource: DataSource): Promise<void> {
    if (!dataSource.isInitialized) {
        return;
    }

    const queryRunner = dataSource.createQueryRunner();
    try {
        // Disable foreign key checks temporarily (if any)
        await queryRunner.query('TRUNCATE TABLE users RESTART IDENTITY CASCADE');
    } catch (error) {
        // If table doesn't exist or other error, try to continue
        console.warn('Error cleaning database:', error);
    } finally {
        await queryRunner.release();
    }
}

/**
 * Closes the database connection
 */
export async function closeDatabase(dataSource: DataSource): Promise<void> {
    if (dataSource && dataSource.isInitialized) {
        await dataSource.destroy();
        testDataSource = null;
    }
}
