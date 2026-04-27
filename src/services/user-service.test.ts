import 'reflect-metadata';
import jwt from 'jsonwebtoken';

import {
    UserServiceImpl,
    RegisterUserDto,
    UpdateProfileDto,
} from './user-service';
import { UserRepository } from '../repositories/user-repository';
import { RefreshTokenRepository } from '../repositories/refresh-token-repository';
import { PasswordResetTokenRepository } from '../repositories/password-reset-token-repository';
import { PasswordManagerService } from './password-manager-service';
import { PasswordResetTokenDelivery } from './password-reset-token-delivery';
import { User } from '../entities/user';
import { RefreshToken } from '../entities/refresh-token';
import { PasswordResetToken } from '../entities/password-reset-token';
import {
    BadRequestError,
    ConflictError,
    UnauthorizedError,
    NotFoundError,
} from '../lib/errors';
import { JwtPayload } from '../middleware/auth-middleware';

// ─── Helpers ──────────────────────────────────────────────────────────────────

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

function makeRegisterDto(
    overrides: Partial<RegisterUserDto> = {}
): RegisterUserDto {
    return {
        email: 'alice@example.com',
        password: 'Password1',
        firstName: 'Alice',
        lastName: 'Smith',
        ...overrides,
    };
}

// ─── Mocks ────────────────────────────────────────────────────────────────────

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
        revokeAllForUser: jest.fn().mockResolvedValue(undefined),
        ...overrides,
    } as jest.Mocked<PasswordResetTokenRepository>;
}

function makeMockPasswordResetTokenDelivery(
    overrides: Partial<PasswordResetTokenDelivery> = {}
): jest.Mocked<PasswordResetTokenDelivery> {
    return {
        sendResetToken: jest.fn().mockResolvedValue(undefined),
        ...overrides,
    } as jest.Mocked<PasswordResetTokenDelivery>;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('UserService', () => {
    let repo: jest.Mocked<UserRepository>;
    let refreshTokenRepo: jest.Mocked<RefreshTokenRepository>;
    let passwordResetTokenRepo: jest.Mocked<PasswordResetTokenRepository>;
    let passwordResetTokenDelivery: jest.Mocked<PasswordResetTokenDelivery>;
    let passwordManager: jest.Mocked<PasswordManagerService>;
    let service: UserServiceImpl;
    let originalEnv: NodeJS.ProcessEnv;

    beforeEach(() => {
        repo = makeMockRepository();
        refreshTokenRepo = makeMockRefreshTokenRepository();
        passwordResetTokenRepo = makeMockPasswordResetTokenRepository();
        passwordResetTokenDelivery = makeMockPasswordResetTokenDelivery();
        passwordManager = makeMockPasswordManager();
        service = new UserServiceImpl(
            repo,
            refreshTokenRepo,
            passwordResetTokenRepo,
            passwordResetTokenDelivery,
            passwordManager
        );

        // Provide JWT env vars for tests that call authenticate
        originalEnv = { ...process.env };
        process.env.JWT_SECRET = 'test-secret';
        process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
        process.env.JWT_EXPIRES_IN = '1h';
        process.env.JWT_REFRESH_EXPIRES_IN = '7d';
    });

    afterEach(() => {
        process.env = originalEnv;
        jest.clearAllMocks();
    });

    // ── register ──────────────────────────────────────────────────────────────

    describe('register', () => {
        it('creates a user and returns a profile DTO (no password field)', async () => {
            const dto = makeRegisterDto();
            const result = await service.register(dto);

            expect(repo.findByEmail).toHaveBeenCalledWith(dto.email);
            expect(passwordManager.toHash).toHaveBeenCalledWith(dto.password);
            expect(repo.create).toHaveBeenCalledWith({
                email: dto.email,
                password: 'salt.hash',
                firstName: dto.firstName,
                lastName: dto.lastName,
            });

            expect(result).toEqual({
                id: 'user-uuid-1',
                email: 'alice@example.com',
                firstName: 'Alice',
                lastName: 'Smith',
                createdAt: expect.any(Date),
                updatedAt: expect.any(Date),
            });
            expect(
                (result as unknown as Record<string, unknown>).password
            ).toBeUndefined();
        });

        it('throws ConflictError when the email is already registered', async () => {
            repo.findByEmail.mockResolvedValue(makeUser());

            await expect(service.register(makeRegisterDto())).rejects.toThrow(
                ConflictError
            );
            await expect(service.register(makeRegisterDto())).rejects.toThrow(
                'Email already in use'
            );
        });

        it('throws ConflictError when a race condition occurs (DB unique constraint violation)', async () => {
            // Pre-check passes
            repo.findByEmail.mockResolvedValue(null);

            // But create fails with a unique constraint error (e.g., Postgres 23505)
            const dbError = new Error(
                'duplicate key value violates unique constraint "UQ_users_email"'
            ) as Error & { code?: string };
            dbError.code = '23505';
            dbError.name = 'QueryFailedError';
            repo.create.mockRejectedValue(dbError);

            await expect(service.register(makeRegisterDto())).rejects.toThrow(
                ConflictError
            );
            await expect(service.register(makeRegisterDto())).rejects.toThrow(
                'Email already in use'
            );
        });

        it('throws ConflictError when a race condition occurs (SQLite UNIQUE constraint failed)', async () => {
            // Pre-check passes
            repo.findByEmail.mockResolvedValue(null);

            // But create fails with a SQLite unique constraint error
            const dbError = new Error(
                'SQLITE_CONSTRAINT: UNIQUE constraint failed: user.email'
            ) as Error & { code?: string; errno?: number };
            dbError.code = 'SQLITE_CONSTRAINT';
            dbError.errno = 19;
            dbError.name = 'QueryFailedError';
            repo.create.mockRejectedValue(dbError);

            await expect(service.register(makeRegisterDto())).rejects.toThrow(
                ConflictError
            );
            await expect(service.register(makeRegisterDto())).rejects.toThrow(
                'Email already in use'
            );
        });

        it('rethrows unrelated database errors', async () => {
            repo.findByEmail.mockResolvedValue(null);

            const dbError = new Error('Connection lost') as Error & {
                code?: string;
            };
            dbError.code = 'ECONNRESET';
            repo.create.mockRejectedValue(dbError);

            await expect(service.register(makeRegisterDto())).rejects.toThrow(
                'Connection lost'
            );
        });

        it('rethrows unique constraint violations on other columns', async () => {
            repo.findByEmail.mockResolvedValue(null);

            const dbError = new Error(
                'SQLITE_CONSTRAINT: UNIQUE constraint failed: user.some_other_column'
            ) as Error & { code?: string; errno?: number };
            dbError.code = 'SQLITE_CONSTRAINT';
            dbError.errno = 19;
            dbError.name = 'QueryFailedError';
            repo.create.mockRejectedValue(dbError);

            await expect(service.register(makeRegisterDto())).rejects.toThrow(
                'SQLITE_CONSTRAINT: UNIQUE constraint failed: user.some_other_column'
            );
            await expect(
                service.register(makeRegisterDto())
            ).rejects.not.toThrow(ConflictError);
        });

        it('throws BadRequestError for an invalid email format', async () => {
            await expect(
                service.register(makeRegisterDto({ email: 'not-an-email' }))
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError when password is too short', async () => {
            await expect(
                service.register(makeRegisterDto({ password: 'Ab1' }))
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError when password has no uppercase letter', async () => {
            await expect(
                service.register(makeRegisterDto({ password: 'password1' }))
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError when password has no lowercase letter', async () => {
            await expect(
                service.register(makeRegisterDto({ password: 'PASSWORD1' }))
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError when password has no digit', async () => {
            await expect(
                service.register(makeRegisterDto({ password: 'PasswordOnly' }))
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError when firstName is missing', async () => {
            await expect(
                service.register(makeRegisterDto({ firstName: '' }))
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError when firstName is only whitespace', async () => {
            await expect(
                service.register(makeRegisterDto({ firstName: '   ' }))
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError when lastName is missing', async () => {
            await expect(
                service.register(makeRegisterDto({ lastName: '' }))
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError when lastName is only whitespace', async () => {
            await expect(
                service.register(makeRegisterDto({ lastName: ' \t ' }))
            ).rejects.toThrow(BadRequestError);
        });

        it('normalizes email and names before registration', async () => {
            const dto = makeRegisterDto({
                email: '  ALICE@example.com  ',
                firstName: '  Alice  ',
                lastName: '  Smith  ',
            });
            await service.register(dto);

            expect(repo.findByEmail).toHaveBeenCalledWith('alice@example.com');
            expect(repo.create).toHaveBeenCalledWith({
                email: 'alice@example.com',
                password: 'salt.hash',
                firstName: 'Alice',
                lastName: 'Smith',
            });
        });
    });

    // ── authenticate ──────────────────────────────────────────────────────────

    describe('authenticate', () => {
        it('returns accessToken and refreshToken for valid credentials', async () => {
            const secret = 'test-secret';
            const refreshSecret = 'test-refresh-secret';
            process.env.JWT_SECRET = secret;
            process.env.JWT_REFRESH_SECRET = refreshSecret;
            const mockUser = makeUser();
            repo.findByEmail.mockResolvedValue(mockUser);
            passwordManager.compare.mockResolvedValue(true);

            const result = await service.authenticate(
                'alice@example.com',
                'Password1'
            );

            expect(result).toHaveProperty('accessToken');
            expect(result).toHaveProperty('refreshToken');
            expect(typeof result.accessToken).toBe('string');
            expect(typeof result.refreshToken).toBe('string');

            const decoded = jwt.verify(
                result.accessToken,
                secret
            ) as JwtPayload;
            expect(decoded.userId).toBe(mockUser.id);
            expect(decoded.email).toBe(mockUser.email);

            const decodedRefresh = jwt.verify(
                result.refreshToken,
                refreshSecret
            ) as {
                userId: string;
                jti: string;
            };
            expect(decodedRefresh.userId).toBe(mockUser.id);
            expect(decodedRefresh.jti).toBeDefined();

            expect(refreshTokenRepo.create).toHaveBeenCalled();
        });

        it('generates non-deterministic refresh tokens even in the same second', async () => {
            const secret = 'test-secret';
            const refreshSecret = 'test-refresh-secret';
            process.env.JWT_SECRET = secret;
            process.env.JWT_REFRESH_SECRET = refreshSecret;
            const mockUser = makeUser();
            repo.findByEmail.mockResolvedValue(mockUser);
            passwordManager.compare.mockResolvedValue(true);

            // Mock Date.now() to return a fixed value
            const now = 1714242660000;
            const dateSpy = jest.spyOn(Date, 'now').mockReturnValue(now);

            const result1 = await service.authenticate(
                'alice@example.com',
                'Password1'
            );
            const result2 = await service.authenticate(
                'alice@example.com',
                'Password1'
            );

            expect(result1.refreshToken).not.toBe(result2.refreshToken);

            const decoded1 = jwt.verify(
                result1.refreshToken,
                refreshSecret
            ) as jwt.JwtPayload;
            const decoded2 = jwt.verify(
                result2.refreshToken,
                refreshSecret
            ) as jwt.JwtPayload;

            expect(decoded1.jti).toBeDefined();
            expect(decoded2.jti).toBeDefined();
            expect(decoded1.jti).not.toBe(decoded2.jti);

            dateSpy.mockRestore();
        });

        it('throws UnauthorizedError when the email is not found', async () => {
            repo.findByEmail.mockResolvedValue(null);

            await expect(
                service.authenticate('unknown@example.com', 'Password1')
            ).rejects.toThrow(UnauthorizedError);
        });

        it('throws UnauthorizedError when the password does not match', async () => {
            repo.findByEmail.mockResolvedValue(makeUser());
            passwordManager.compare.mockResolvedValue(false);

            await expect(
                service.authenticate('alice@example.com', 'WrongPassword1')
            ).rejects.toThrow(UnauthorizedError);
        });

        it('throws UnauthorizedError when the stored password hash is malformed', async () => {
            repo.findByEmail.mockResolvedValue(
                makeUser({ password: 'malformed-hash' })
            );
            // The real PasswordManagerService would return false for this,
            // but we are using a mock here.
            passwordManager.compare.mockResolvedValue(false);

            await expect(
                service.authenticate('alice@example.com', 'Password1')
            ).rejects.toThrow(UnauthorizedError);

            expect(passwordManager.compare).toHaveBeenCalledWith(
                'malformed-hash',
                'Password1'
            );
        });

        it('uses a generic error message that does not reveal which field failed', async () => {
            repo.findByEmail.mockResolvedValue(null);

            const error = await service
                .authenticate('unknown@example.com', 'Password1')
                .catch(e => e);

            expect(error).toBeInstanceOf(UnauthorizedError);
            expect(error.message).toBe('Invalid credentials');
        });

        it('retries token generation once if a unique constraint violation occurs', async () => {
            const secret = 'test-secret';
            const refreshSecret = 'test-refresh-secret';
            process.env.JWT_SECRET = secret;
            process.env.JWT_REFRESH_SECRET = refreshSecret;
            const mockUser = makeUser();
            repo.findByEmail.mockResolvedValue(mockUser);
            passwordManager.compare.mockResolvedValue(true);

            // First call fails with unique constraint violation
            refreshTokenRepo.create
                .mockRejectedValueOnce({ code: 'SQLITE_CONSTRAINT' })
                .mockResolvedValueOnce({ id: 'rt-id-2' } as RefreshToken);

            const result = await service.authenticate(
                'alice@example.com',
                'Password1'
            );

            expect(result).toBeDefined();
            expect(refreshTokenRepo.create).toHaveBeenCalledTimes(2);
        });

        it('throws after max retries if unique constraint violations persist', async () => {
            const secret = 'test-secret';
            const refreshSecret = 'test-refresh-secret';
            process.env.JWT_SECRET = secret;
            process.env.JWT_REFRESH_SECRET = refreshSecret;
            const mockUser = makeUser();
            repo.findByEmail.mockResolvedValue(mockUser);
            passwordManager.compare.mockResolvedValue(true);

            refreshTokenRepo.create.mockImplementation(() => {
                const err = new Error('Unique constraint failed') as Error & {
                    code?: string;
                };
                err.code = 'SQLITE_CONSTRAINT';
                return Promise.reject(err);
            });

            await expect(
                service.authenticate('alice@example.com', 'Password1')
            ).rejects.toThrow('Unique constraint failed');

            expect(refreshTokenRepo.create).toHaveBeenCalledTimes(2);
        });

        it('normalizes email before authentication', async () => {
            repo.findByEmail.mockResolvedValue(
                makeUser({ email: 'alice@example.com' })
            );
            passwordManager.compare.mockResolvedValue(true);

            await service.authenticate('  ALICE@example.com  ', 'Password1');

            expect(repo.findByEmail).toHaveBeenCalledWith('alice@example.com');
        });

        it('throws BadRequestError when email or password is missing', async () => {
            await expect(service.authenticate('', 'Password1')).rejects.toThrow(
                BadRequestError
            );
            await expect(
                service.authenticate('alice@example.com', '')
            ).rejects.toThrow(BadRequestError);
        });
    });

    // ── refresh ──────────────────────────────────────────────────────────────

    describe('refresh', () => {
        it('returns new tokens for a valid refresh token', async () => {
            const refreshSecret = 'test-refresh-secret';
            const mockUser = makeUser();
            const refreshToken = jwt.sign(
                { userId: mockUser.id, jti: 'test-jti' },
                refreshSecret,
                {
                    expiresIn: '7d',
                    algorithm: 'HS256',
                    issuer: 'case-study-api',
                    audience: 'case-study-refresh-tokens',
                }
            );

            refreshTokenRepo.findActiveByTokenHash.mockResolvedValue({
                id: 'rt-id',
                userId: mockUser.id,
                tokenHash: 'some-hash',
                expiresAt: new Date(Date.now() + 100000),
                createdAt: new Date(),
            } as RefreshToken);
            repo.findById.mockResolvedValue(mockUser);

            const result = await service.refresh(refreshToken);

            expect(result).toHaveProperty('accessToken');
            expect(result).toHaveProperty('refreshToken');
            expect(refreshTokenRepo.revoke).toHaveBeenCalledWith('rt-id');
            expect(refreshTokenRepo.create).toHaveBeenCalled();
        });

        it('throws UnauthorizedError for an invalid refresh token', async () => {
            await expect(service.refresh('invalid-token')).rejects.toThrow(
                UnauthorizedError
            );
        });

        it('throws UnauthorizedError if the refresh token is revoked or expired', async () => {
            const refreshSecret = 'test-refresh-secret';
            const mockUser = makeUser();
            const refreshToken = jwt.sign(
                { userId: mockUser.id, jti: 'test-jti' },
                refreshSecret,
                {
                    expiresIn: '7d',
                    algorithm: 'HS256',
                    issuer: 'case-study-api',
                    audience: 'case-study-refresh-tokens',
                }
            );

            refreshTokenRepo.findActiveByTokenHash.mockResolvedValue(null);

            await expect(service.refresh(refreshToken)).rejects.toThrow(
                UnauthorizedError
            );
        });
    });

    // ── logout ───────────────────────────────────────────────────────────────

    describe('logout', () => {
        it('calls revokeByTokenHash with hashed token', async () => {
            const refreshToken = 'some-refresh-token';

            await service.logout(refreshToken);

            expect(refreshTokenRepo.revokeByTokenHash).toHaveBeenCalled();
        });

        it('does not throw if the refresh token does not exist', async () => {
            await expect(service.logout('nonexistent')).resolves.not.toThrow();
        });
    });

    // ── getProfile ────────────────────────────────────────────────────────────

    describe('getProfile', () => {
        it('returns the user profile DTO for a valid userId', async () => {
            repo.findById.mockResolvedValue(makeUser());

            const result = await service.getProfile('user-uuid-1');

            expect(repo.findById).toHaveBeenCalledWith('user-uuid-1');
            expect(result).toMatchObject({
                id: 'user-uuid-1',
                email: 'alice@example.com',
                firstName: 'Alice',
                lastName: 'Smith',
            });
            expect(
                (result as unknown as Record<string, unknown>).password
            ).toBeUndefined();
        });

        it('throws NotFoundError when the user does not exist', async () => {
            repo.findById.mockResolvedValue(null);

            await expect(service.getProfile('nonexistent-id')).rejects.toThrow(
                NotFoundError
            );
            await expect(service.getProfile('nonexistent-id')).rejects.toThrow(
                'User not found'
            );
        });
    });

    // ── updateProfile ─────────────────────────────────────────────────────────

    describe('updateProfile', () => {
        it('updates firstName and returns the updated profile DTO', async () => {
            const updatedUser = makeUser({ firstName: 'Alicia' });
            repo.findById.mockResolvedValue(makeUser());
            repo.update.mockResolvedValue(updatedUser);

            const result = await service.updateProfile('user-uuid-1', {
                firstName: 'Alicia',
            });

            expect(repo.update).toHaveBeenCalledWith('user-uuid-1', {
                firstName: 'Alicia',
            });
            expect(result.firstName).toBe('Alicia');
        });

        it('updates lastName and returns the updated profile DTO', async () => {
            const updatedUser = makeUser({ lastName: 'Jones' });
            repo.findById.mockResolvedValue(makeUser());
            repo.update.mockResolvedValue(updatedUser);

            const result = await service.updateProfile('user-uuid-1', {
                lastName: 'Jones',
            });

            expect(repo.update).toHaveBeenCalledWith('user-uuid-1', {
                lastName: 'Jones',
            });
            expect(result.lastName).toBe('Jones');
        });

        it('updates both firstName and lastName', async () => {
            const updatedUser = makeUser({
                firstName: 'Alicia',
                lastName: 'Jones',
            });
            repo.findById.mockResolvedValue(makeUser());
            repo.update.mockResolvedValue(updatedUser);

            const dto: UpdateProfileDto = {
                firstName: 'Alicia',
                lastName: 'Jones',
            };
            const result = await service.updateProfile('user-uuid-1', dto);

            expect(result.firstName).toBe('Alicia');
            expect(result.lastName).toBe('Jones');
        });

        it('trims firstName and lastName during update', async () => {
            const updatedUser = makeUser({
                firstName: 'Alicia',
                lastName: 'Jones',
            });
            repo.findById.mockResolvedValue(makeUser());
            repo.update.mockResolvedValue(updatedUser);

            await service.updateProfile('user-uuid-1', {
                firstName: '  Alicia  ',
                lastName: '  Jones  ',
            });

            expect(repo.update).toHaveBeenCalledWith('user-uuid-1', {
                firstName: 'Alicia',
                lastName: 'Jones',
            });
        });

        it('throws BadRequestError when firstName is only whitespace', async () => {
            await expect(
                service.updateProfile('user-uuid-1', { firstName: '   ' })
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError when lastName is only whitespace', async () => {
            await expect(
                service.updateProfile('user-uuid-1', { lastName: ' \n ' })
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError when neither firstName nor lastName is provided', async () => {
            await expect(
                service.updateProfile('user-uuid-1', {})
            ).rejects.toThrow(BadRequestError);
        });

        it('throws NotFoundError when the user does not exist', async () => {
            repo.findById.mockResolvedValue(null);

            await expect(
                service.updateProfile('nonexistent-id', { firstName: 'Bob' })
            ).rejects.toThrow(NotFoundError);
        });

        it('does not expose the password field in the returned DTO', async () => {
            repo.findById.mockResolvedValue(makeUser());
            repo.update.mockResolvedValue(makeUser({ firstName: 'Alicia' }));

            const result = await service.updateProfile('user-uuid-1', {
                firstName: 'Alicia',
            });

            expect(
                (result as unknown as Record<string, unknown>).password
            ).toBeUndefined();
        });
    });

    // ── requestPasswordReset ──────────────────────────────────────────────────

    describe('requestPasswordReset', () => {
        it('creates a reset token if the email exists', async () => {
            const user = makeUser();
            repo.findByEmail.mockResolvedValue(user);

            await service.requestPasswordReset('alice@example.com');

            expect(repo.findByEmail).toHaveBeenCalledWith('alice@example.com');
            expect(
                passwordResetTokenRepo.revokeAllForUser
            ).toHaveBeenCalledWith(user.id);
            expect(passwordResetTokenRepo.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    userId: user.id,
                    tokenHash: expect.any(String),
                    expiresAt: expect.any(Date),
                })
            );
            expect(
                passwordResetTokenDelivery.sendResetToken
            ).toHaveBeenCalledWith(user.email, expect.any(String));
        });

        it('does not create a reset token if the email does not exist, but does not throw', async () => {
            repo.findByEmail.mockResolvedValue(null);

            await service.requestPasswordReset('unknown@example.com');

            expect(repo.findByEmail).toHaveBeenCalledWith(
                'unknown@example.com'
            );
            expect(passwordResetTokenRepo.create).not.toHaveBeenCalled();
            expect(
                passwordResetTokenDelivery.sendResetToken
            ).not.toHaveBeenCalled();
        });

        it('throws BadRequestError for invalid email', async () => {
            await expect(
                service.requestPasswordReset('invalid-email')
            ).rejects.toThrow(BadRequestError);
        });
    });

    // ── confirmPasswordReset ──────────────────────────────────────────────────

    describe('confirmPasswordReset', () => {
        it('updates password and marks token as used for a valid token', async () => {
            const user = makeUser();
            const token = {
                id: 'token-id',
                userId: user.id,
                expiresAt: new Date(Date.now() + 3600000),
                usedAt: undefined,
            };
            passwordResetTokenRepo.findByTokenHash.mockResolvedValue(
                token as PasswordResetToken
            );
            passwordManager.toHash.mockResolvedValue('new-salt.new-hash');

            await service.confirmPasswordReset('valid-token', 'NewPassword1');

            expect(passwordResetTokenRepo.findByTokenHash).toHaveBeenCalled();
            expect(passwordManager.toHash).toHaveBeenCalledWith('NewPassword1');
            expect(repo.updatePassword).toHaveBeenCalledWith(
                user.id,
                'new-salt.new-hash'
            );
            expect(
                passwordResetTokenRepo.revokeAllForUser
            ).toHaveBeenCalledWith(user.id);
            expect(refreshTokenRepo.revokeAllForUser).toHaveBeenCalledWith(
                user.id
            );
        });

        it('throws BadRequestError if token is missing', async () => {
            await expect(
                service.confirmPasswordReset('', 'NewPassword1')
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError if token does not exist', async () => {
            passwordResetTokenRepo.findByTokenHash.mockResolvedValue(null);

            await expect(
                service.confirmPasswordReset('invalid-token', 'NewPassword1')
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError if token is already used', async () => {
            passwordResetTokenRepo.findByTokenHash.mockResolvedValue({
                id: 'token-id',
                usedAt: new Date(),
            } as PasswordResetToken);

            await expect(
                service.confirmPasswordReset('used-token', 'NewPassword1')
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError if token is expired', async () => {
            passwordResetTokenRepo.findByTokenHash.mockResolvedValue({
                id: 'token-id',
                expiresAt: new Date(Date.now() - 3600000),
            } as PasswordResetToken);

            await expect(
                service.confirmPasswordReset('expired-token', 'NewPassword1')
            ).rejects.toThrow(BadRequestError);
        });

        it('throws BadRequestError if new password is weak', async () => {
            await expect(
                service.confirmPasswordReset('token', 'weak')
            ).rejects.toThrow(BadRequestError);
        });
    });
});
