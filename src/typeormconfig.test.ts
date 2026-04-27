import { getDataSource } from './typeormconfig';
import { SSMClient } from '@aws-sdk/client-ssm';

jest.mock('@aws-sdk/client-ssm');

describe('typeormconfig', () => {
    const originalEnv = process.env;

    beforeEach(() => {
        jest.resetModules();
        process.env = { ...originalEnv };
        jest.clearAllMocks();
    });

    afterAll(() => {
        process.env = originalEnv;
    });

    describe('sqlite', () => {
        it('should use default sqlite database name if DATABASE_NAME is not set', async () => {
            process.env.DATABASE_TYPE = 'sqlite';
            delete process.env.DATABASE_NAME;

            const dataSource = await getDataSource();
            expect(dataSource.options.type).toBe('sqlite');
            expect((dataSource.options as { database: string }).database).toBe(
                'database.sqlite'
            );
            expect(dataSource.options.synchronize).toBe(true);
        });

        it('should use provided DATABASE_NAME for sqlite', async () => {
            process.env.DATABASE_TYPE = 'sqlite';
            process.env.DATABASE_NAME = 'test.sqlite';

            const dataSource = await getDataSource();
            expect(dataSource.options.type).toBe('sqlite');
            expect((dataSource.options as { database: string }).database).toBe(
                'test.sqlite'
            );
        });
    });

    describe('postgres (development)', () => {
        it('should use environment variables when DATABASE_HOST is set', async () => {
            process.env.DATABASE_HOST = 'localhost';
            process.env.DATABASE_NAME = 'mydb';
            process.env.DATABASE_USER = 'user';
            process.env.DATABASE_PASSWORD = 'pass';
            process.env.DATABASE_PORT = '5432';

            const dataSource = await getDataSource();
            expect(dataSource.options.type).toBe('postgres');
            const opts = dataSource.options as unknown as Record<
                string,
                unknown
            >;
            expect(opts.host).toBe('localhost');
            expect(opts.database).toBe('mydb');
            expect(opts.username).toBe('user');
            expect(opts.password).toBe('pass');
            expect(opts.port).toBe(5432);
            expect(opts.synchronize).toBe(false);
        });

        it('should enable synchronize when DATABASE_SYNCHRONIZE is true', async () => {
            process.env.DATABASE_HOST = 'localhost';
            process.env.DATABASE_NAME = 'mydb';
            process.env.DATABASE_USER = 'user';
            process.env.DATABASE_PASSWORD = 'pass';
            process.env.DATABASE_SYNCHRONIZE = 'true';

            const dataSource = await getDataSource();
            expect(dataSource.options.synchronize).toBe(true);
        });

        it('should fail if required postgres env vars are missing', async () => {
            process.env.DATABASE_HOST = 'localhost';
            // Missing others

            await expect(getDataSource()).rejects.toThrow(
                'Missing required database configuration: DATABASE_NAME, DATABASE_USER, DATABASE_PASSWORD'
            );
        });
    });

    describe('postgres (production / SSM fallback)', () => {
        it('should fall back to SSM if DATABASE_HOST and DATABASE_TYPE are not set', async () => {
            delete process.env.DATABASE_TYPE;
            delete process.env.DATABASE_HOST;

            const mockSend = jest.fn().mockResolvedValue({
                Parameters: [
                    { Name: 'k8s_rds_host', Value: 'ssm-host' },
                    { Name: 'k8s_rds_db_name', Value: 'ssm-db' },
                    { Name: 'k8s_rds_master_username', Value: 'ssm-user' },
                    { Name: 'k8s_rds_master_password', Value: 'ssm-pass' },
                ],
            });
            (SSMClient.prototype.send as jest.Mock).mockImplementation(
                mockSend
            );

            const dataSource = await getDataSource();
            const opts = dataSource.options as unknown as Record<
                string,
                unknown
            >;
            expect(opts.type).toBe('postgres');
            expect(opts.host).toBe('ssm-host');
            expect(opts.database).toBe('ssm-db');
            expect(opts.username).toBe('ssm-user');
            expect(opts.password).toBe('ssm-pass');
            expect(opts.synchronize).toBe(false);
        });

        it('should enable synchronize for SSM when DATABASE_SYNCHRONIZE is true', async () => {
            delete process.env.DATABASE_TYPE;
            delete process.env.DATABASE_HOST;
            process.env.DATABASE_SYNCHRONIZE = 'true';

            const mockSend = jest.fn().mockResolvedValue({
                Parameters: [
                    { Name: 'k8s_rds_host', Value: 'ssm-host' },
                    { Name: 'k8s_rds_db_name', Value: 'ssm-db' },
                    { Name: 'k8s_rds_master_username', Value: 'ssm-user' },
                    { Name: 'k8s_rds_master_password', Value: 'ssm-pass' },
                ],
            });
            (SSMClient.prototype.send as jest.Mock).mockImplementation(
                mockSend
            );

            const dataSource = await getDataSource();
            expect(dataSource.options.synchronize).toBe(true);
        });

        it('should throw when SSM fails', async () => {
            delete process.env.DATABASE_TYPE;
            delete process.env.DATABASE_HOST;

            (SSMClient.prototype.send as jest.Mock).mockRejectedValue(
                new Error('SSM error')
            );

            await expect(getDataSource()).rejects.toThrow(
                'Failed to read parameters from SSM: SSM error'
            );
        });

        it('should throw when SSM returns missing parameters', async () => {
            delete process.env.DATABASE_TYPE;
            delete process.env.DATABASE_HOST;

            const mockSend = jest.fn().mockResolvedValue({
                Parameters: [
                    { Name: 'k8s_rds_host', Value: 'ssm-host' },
                    // Missing others
                ],
            });
            (SSMClient.prototype.send as jest.Mock).mockImplementation(
                mockSend
            );

            await expect(getDataSource()).rejects.toThrow(
                'Missing required SSM parameters: k8s_rds_db_name, k8s_rds_master_username, k8s_rds_master_password'
            );
        });
    });
});
