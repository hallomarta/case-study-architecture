import 'reflect-metadata';
import jwt from 'jsonwebtoken';
import { UserServiceImpl } from './user-service';
import { UserRepository } from '../repositories/user-repository';
import { RefreshTokenRepository } from '../repositories/refresh-token-repository';
import { PasswordResetTokenRepository } from '../repositories/password-reset-token-repository';
import { PasswordManagerService } from './password-manager-service';
import { LogPasswordResetTokenDelivery } from './password-reset-token-delivery';
import { User } from '../entities/user';
import { RefreshToken } from '../entities/refresh-token';
import { UnauthorizedError } from '../lib/errors';

function makeUser(overrides: Partial<User> = {}): User {
    const user = new User();
    user.id = 'user-uuid-1';
    user.email = 'alice@example.com';
    user.password = 'salt.hash';
    user.firstName = 'Alice';
    user.lastName = 'Smith';
    user.createdAt = new Date('2024-01-01T00:00:00Z');
    user.updatedAt = new Date('2024-01-01T00:00:00Z');
    return Object.assign(user, overrides);
}

function makeMockRepository(
    overrides: Partial<UserRepository> = {}
): jest.Mocked<UserRepository> {
    return {
        findByEmail: jest.fn().mockResolvedValue(null),
        findById: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(makeUser()),
        update: jest.fn().mockResolvedValue(makeUser()),
        updatePassword: jest.fn().mockResolvedValue(undefined),
        ...overrides,
    } as jest.Mocked<UserRepository>;
}

function makeMockPasswordManager(
    overrides: Partial<PasswordManagerService> = {}
): jest.Mocked<PasswordManagerService> {
    return {
        toHash: jest.fn().mockResolvedValue('salt.hash'),
        compare: jest.fn().mockResolvedValue(true),
        ...overrides,
    } as jest.Mocked<PasswordManagerService>;
}

function makeMockRefreshTokenRepository(
    overrides: Partial<RefreshTokenRepository> = {}
): jest.Mocked<RefreshTokenRepository> {
    return {
        create: jest.fn().mockResolvedValue({ id: 'rt-id' }),
        findByTokenHash: jest.fn().mockResolvedValue(null),
        findActiveByTokenHash: jest.fn().mockResolvedValue(null),
        revoke: jest.fn().mockResolvedValue(undefined),
        revokeByTokenHash: jest.fn().mockResolvedValue(undefined),
        revokeAllForUser: jest.fn().mockResolvedValue(undefined),
        deleteAllExpired: jest.fn().mockResolvedValue(undefined),
        ...overrides,
    } as jest.Mocked<RefreshTokenRepository>;
}

function makeMockPasswordResetTokenRepository(
    overrides: Partial<PasswordResetTokenRepository> = {}
): jest.Mocked<PasswordResetTokenRepository> {
    return {
        create: jest.fn().mockResolvedValue({ id: 'prt-id' }),
        findByTokenHash: jest.fn().mockResolvedValue(null),
        markAsUsed: jest.fn().mockResolvedValue(undefined),
        ...overrides,
    } as jest.Mocked<PasswordResetTokenRepository>;
}

describe('UserService - Refresh Token Validation', () => {
    let repo: jest.Mocked<UserRepository>;
    let refreshTokenRepo: jest.Mocked<RefreshTokenRepository>;
    let passwordResetTokenRepo: jest.Mocked<PasswordResetTokenRepository>;
    let passwordManager: jest.Mocked<PasswordManagerService>;
    let service: UserServiceImpl;
    let originalEnv: NodeJS.ProcessEnv;
    const refreshSecret = 'test-refresh-secret';

    beforeEach(() => {
        repo = makeMockRepository();
        refreshTokenRepo = makeMockRefreshTokenRepository();
        passwordResetTokenRepo = makeMockPasswordResetTokenRepository();
        passwordManager = makeMockPasswordManager();
        const delivery = new LogPasswordResetTokenDelivery();
        service = new UserServiceImpl(
            repo,
            refreshTokenRepo,
            passwordResetTokenRepo,
            delivery,
            passwordManager
        );

        originalEnv = { ...process.env };
        process.env.JWT_SECRET = 'test-secret';
        process.env.JWT_REFRESH_SECRET = refreshSecret;
    });

    afterEach(() => {
        process.env = originalEnv;
        jest.clearAllMocks();
    });

    it('throws UnauthorizedError for a signed refresh token with no userId', async () => {
        const refreshToken = jwt.sign({}, refreshSecret);
        refreshTokenRepo.findActiveByTokenHash.mockResolvedValue({
            id: 'rt-id',
            userId: 'some-user-id',
            tokenHash: 'some-hash',
            expiresAt: new Date(Date.now() + 100000),
            createdAt: new Date(),
        } as RefreshToken);

        await expect(service.refresh(refreshToken)).rejects.toThrow(
            UnauthorizedError
        );
        await expect(service.refresh(refreshToken)).rejects.toThrow(
            'Invalid refresh token'
        );
    });

    it('throws UnauthorizedError for a signed refresh token with empty userId', async () => {
        const refreshToken = jwt.sign({ userId: '' }, refreshSecret);
        refreshTokenRepo.findActiveByTokenHash.mockResolvedValue({
            id: 'rt-id',
            userId: 'some-user-id',
            tokenHash: 'some-hash',
            expiresAt: new Date(Date.now() + 100000),
            createdAt: new Date(),
        } as RefreshToken);

        await expect(service.refresh(refreshToken)).rejects.toThrow(
            UnauthorizedError
        );
        await expect(service.refresh(refreshToken)).rejects.toThrow(
            'Invalid refresh token'
        );
    });

    it('throws UnauthorizedError for a signed refresh token with non-string userId', async () => {
        const refreshToken = jwt.sign({ userId: 123 }, refreshSecret);
        refreshTokenRepo.findActiveByTokenHash.mockResolvedValue({
            id: 'rt-id',
            userId: 'some-user-id',
            tokenHash: 'some-hash',
            expiresAt: new Date(Date.now() + 100000),
            createdAt: new Date(),
        } as RefreshToken);

        await expect(service.refresh(refreshToken)).rejects.toThrow(
            UnauthorizedError
        );
        await expect(service.refresh(refreshToken)).rejects.toThrow(
            'Invalid refresh token'
        );
    });

    it('throws UnauthorizedError when decoded userId does not match storedToken userId', async () => {
        const mockUser = makeUser();
        const refreshToken = jwt.sign(
            { userId: mockUser.id, jti: 'some-jti' },
            refreshSecret
        );

        refreshTokenRepo.findActiveByTokenHash.mockResolvedValue({
            id: 'rt-id',
            userId: 'different-user-id',
            tokenHash: 'some-hash',
            expiresAt: new Date(Date.now() + 100000),
            createdAt: new Date(),
        } as RefreshToken);

        await expect(service.refresh(refreshToken)).rejects.toThrow(
            UnauthorizedError
        );
        await expect(service.refresh(refreshToken)).rejects.toThrow(
            'Invalid refresh token'
        );
    });

    it('throws UnauthorizedError for a signed refresh token with no jti', async () => {
        const refreshToken = jwt.sign(
            { userId: 'some-user-id' },
            refreshSecret
        );
        await expect(service.refresh(refreshToken)).rejects.toThrow(
            UnauthorizedError
        );
        await expect(service.refresh(refreshToken)).rejects.toThrow(
            'Invalid refresh token'
        );
    });

    it('throws UnauthorizedError for a signed refresh token with empty jti', async () => {
        const refreshToken = jwt.sign(
            { userId: 'some-user-id', jti: '' },
            refreshSecret
        );
        await expect(service.refresh(refreshToken)).rejects.toThrow(
            UnauthorizedError
        );
        await expect(service.refresh(refreshToken)).rejects.toThrow(
            'Invalid refresh token'
        );
    });

    it('throws UnauthorizedError for a signed refresh token with non-string jti', async () => {
        const refreshToken = jwt.sign(
            { userId: 'some-user-id', jti: 123 },
            refreshSecret
        );
        await expect(service.refresh(refreshToken)).rejects.toThrow(
            UnauthorizedError
        );
        await expect(service.refresh(refreshToken)).rejects.toThrow(
            'Invalid refresh token'
        );
    });
});
