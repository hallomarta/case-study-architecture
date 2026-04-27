import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { RefreshToken } from '../entities/refresh-token';
import { User } from '../entities/user';
import { PasswordResetToken } from '../entities/password-reset-token';
import { RefreshTokenRepositoryImpl } from './refresh-token-repository';

describe('RefreshTokenRepository', () => {
    let dataSource: DataSource;
    let repository: RefreshTokenRepositoryImpl;
    let testUser: User;

    beforeAll(async () => {
        dataSource = new DataSource({
            type: 'sqlite',
            database: ':memory:',
            entities: [User, RefreshToken, PasswordResetToken],
            synchronize: true,
        });
        await dataSource.initialize();
        repository = new RefreshTokenRepositoryImpl(dataSource);

        const userRepo = dataSource.getRepository(User);
        testUser = userRepo.create({
            email: 'test@example.com',
            password: 'password',
            firstName: 'Test',
            lastName: 'User',
        });
        await userRepo.save(testUser);
    });

    afterAll(async () => {
        await dataSource.destroy();
    });

    beforeEach(async () => {
        await dataSource.getRepository(RefreshToken).clear();
    });

    it('should find an active token by hash', async () => {
        const tokenHash = 'active-hash';
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 1);

        await repository.create({
            userId: testUser.id,
            tokenHash,
            expiresAt,
        });

        const found = await repository.findActiveByTokenHash(tokenHash);
        expect(found).not.toBeNull();
        expect(found?.tokenHash).toBe(tokenHash);
    });

    it('should not find a revoked token with findActiveByTokenHash', async () => {
        const tokenHash = 'revoked-hash';
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 1);

        const token = await repository.create({
            userId: testUser.id,
            tokenHash,
            expiresAt,
        });

        await repository.revoke(token.id);

        const found = await repository.findActiveByTokenHash(tokenHash);
        expect(found).toBeNull();
    });

    it('should not find an expired token with findActiveByTokenHash', async () => {
        const tokenHash = 'expired-hash';
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() - 1);

        await repository.create({
            userId: testUser.id,
            tokenHash,
            expiresAt,
        });

        const found = await repository.findActiveByTokenHash(tokenHash);
        expect(found).toBeNull();
    });

    it('should revoke a token by hash', async () => {
        const tokenHash = 'revoke-me-hash';
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 1);

        await repository.create({
            userId: testUser.id,
            tokenHash,
            expiresAt,
        });

        await repository.revokeByTokenHash(tokenHash);

        const found = await repository.findByTokenHash(tokenHash);
        expect(found?.revokedAt).not.toBeNull();
    });

    it('should revoke all active tokens for a user', async () => {
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 1);

        await repository.create({
            userId: testUser.id,
            tokenHash: 'h1',
            expiresAt,
        });
        await repository.create({
            userId: testUser.id,
            tokenHash: 'h2',
            expiresAt,
        });

        await repository.revokeAllForUser(testUser.id);

        const t1 = await repository.findByTokenHash('h1');
        const t2 = await repository.findByTokenHash('h2');

        expect(t1?.revokedAt).not.toBeNull();
        expect(t2?.revokedAt).not.toBeNull();
    });

    it('should delete all expired tokens', async () => {
        const expiredDate = new Date();
        expiredDate.setHours(expiredDate.getHours() - 1);
        const futureDate = new Date();
        futureDate.setHours(futureDate.getHours() + 1);

        await repository.create({
            userId: testUser.id,
            tokenHash: 'expired',
            expiresAt: expiredDate,
        });
        await repository.create({
            userId: testUser.id,
            tokenHash: 'active',
            expiresAt: futureDate,
        });

        await repository.deleteAllExpired();

        const expired = await repository.findByTokenHash('expired');
        const active = await repository.findByTokenHash('active');

        expect(expired).toBeNull();
        expect(active).not.toBeNull();
    });

    it('should throw an error if tokenHash is not unique', async () => {
        const tokenHash = 'duplicate-hash';
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + 1);

        await repository.create({
            userId: testUser.id,
            tokenHash,
            expiresAt,
        });

        await expect(
            repository.create({
                userId: testUser.id,
                tokenHash,
                expiresAt,
            })
        ).rejects.toThrow();
    });
});
