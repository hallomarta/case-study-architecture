import 'reflect-metadata';
import { bootstrap } from './index';
import * as typeormConfig from './typeormconfig';
import { DataSource } from 'typeorm';

jest.mock('./typeormconfig');

describe('bootstrap', () => {
    beforeEach(() => {
        jest.clearAllMocks();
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
