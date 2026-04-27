import 'reflect-metadata';
import { bootstrap } from './index';
import * as typeormConfig from './typeormconfig';
import { DataSource } from 'typeorm';

jest.mock('./typeormconfig');

describe('bootstrap', () => {
    let originalEnv: NodeJS.ProcessEnv;

    beforeEach(() => {
        jest.clearAllMocks();
        originalEnv = { ...process.env };
        process.env.JWT_SECRET = 'secret1';
        process.env.JWT_REFRESH_SECRET = 'secret2';
    });

    afterEach(() => {
        process.env = originalEnv;
    });

    it('should throw an error if JWT_SECRET is missing', async () => {
        delete process.env.JWT_SECRET;
        await expect(bootstrap()).rejects.toThrow(
            'Environment variable JWT_SECRET is missing'
        );
    });

    it('should throw an error if JWT_REFRESH_SECRET is missing', async () => {
        delete process.env.JWT_REFRESH_SECRET;
        await expect(bootstrap()).rejects.toThrow(
            'Environment variable JWT_REFRESH_SECRET is missing'
        );
    });

    it('should throw an error if JWT_SECRET and JWT_REFRESH_SECRET are the same', async () => {
        process.env.JWT_SECRET = 'same-secret';
        process.env.JWT_REFRESH_SECRET = 'same-secret';
        await expect(bootstrap()).rejects.toThrow(
            'JWT_SECRET and JWT_REFRESH_SECRET must be different for security'
        );
    });

    it('should throw an error if database initialization fails', async () => {
        const mockDataSource = {
            initialize: jest
                .fn()
                .mockRejectedValue(new Error('DB Init Failed')),
        } as unknown as DataSource;

        (typeormConfig.getDataSource as jest.Mock).mockResolvedValue(
            mockDataSource
        );

        await expect(bootstrap()).rejects.toThrow('DB Init Failed');
    });

    it('should successfully initialize and return app and dataSource', async () => {
        const mockDataSource = {
            initialize: jest.fn().mockResolvedValue(undefined),
            destroy: jest.fn().mockResolvedValue(undefined),
            getRepository: jest.fn().mockReturnValue({}),
        } as unknown as DataSource;

        (typeormConfig.getDataSource as jest.Mock).mockResolvedValue(
            mockDataSource
        );

        const result = await bootstrap();
        expect(result).toHaveProperty('app');
        expect(result).toHaveProperty('dataSource');
        expect(mockDataSource.initialize).toHaveBeenCalled();
    });
});
