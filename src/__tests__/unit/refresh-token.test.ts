import type { User } from '../../entities/user';
import type { PasswordResetTokenRepository } from '../../repositories/password-reset-token-repository';
import type { RefreshTokenRepository } from '../../repositories/refresh-token-repository';
import type { UserRepository } from '../../repositories/user-repository';
import type { EmailService } from '../../services/email-service';
import type { EventBus } from '../../services/event-bus';
import type { PasswordManagerService } from '../../services/password-manager-service';
import {
    InvalidCredentialsError,
    InvalidRefreshTokenError,
    UserNotFoundError,
    UserServiceImpl,
} from '../../services/user-service';

describe('Refresh Token Functionality', () => {
    let userService: UserServiceImpl;
    let mockUserRepository: jest.Mocked<UserRepository>;
    let mockPasswordManager: jest.Mocked<PasswordManagerService>;
    let mockRefreshTokenRepository: jest.Mocked<RefreshTokenRepository>;
    let mockPasswordResetTokenRepository: jest.Mocked<PasswordResetTokenRepository>;
    let mockEmailService: jest.Mocked<EmailService>;
    let mockEventBus: jest.Mocked<EventBus>;

    const mockUser: User = {
        id: 'test-uuid-123',
        email: 'test@example.com',
        password: 'hashedpassword.salt',
        firstName: 'John',
        lastName: 'Doe',
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
    };

    beforeEach(() => {
        mockUserRepository = {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
        };

        mockPasswordManager = {
            toHash: jest.fn(),
            compare: jest.fn(),
        };

        mockRefreshTokenRepository = {
            create: jest.fn(),
            findByToken: jest.fn(),
            revokeByToken: jest.fn(),
            revokeAllForUser: jest.fn(),
        };

        mockPasswordResetTokenRepository = {
            create: jest.fn().mockResolvedValue({ token: 'mock-reset-token' }),
            findByToken: jest.fn(),
            markAsUsed: jest.fn(),
            deleteExpired: jest.fn(),
        };

        mockEmailService = {
            sendPasswordResetEmail: jest.fn().mockResolvedValue(undefined),
        };

        mockEventBus = {
            emit: jest.fn(),
            on: jest.fn(),
            off: jest.fn(),
        };

        userService = new UserServiceImpl(
            mockUserRepository,
            mockPasswordManager,
            mockRefreshTokenRepository,
            mockPasswordResetTokenRepository,
            mockEmailService,
            mockEventBus
        );
    });

    describe('authenticate', () => {
        const credentials = {
            email: 'test@example.com',
            password: 'Password123',
        };

        it('should return both accessToken and refreshToken on successful login', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            mockPasswordManager.compare.mockResolvedValue(true);
            mockRefreshTokenRepository.create.mockResolvedValue({
                token: 'refresh-token-123',
            });
            mockUserRepository.update.mockResolvedValue({
                ...mockUser,
                lastLoginAt: new Date(),
            });

            const result = await userService.authenticate(credentials);

            expect(result.accessToken).toBeDefined();
            expect(result.refreshToken).toBe('refresh-token-123');
            expect(result.user).not.toHaveProperty('password');
            expect(mockRefreshTokenRepository.create).toHaveBeenCalledWith(
                mockUser.id,
                expect.any(Date)
            );
        });

        it('should throw InvalidCredentialsError for wrong password', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            mockPasswordManager.compare.mockResolvedValue(false);

            await expect(userService.authenticate(credentials)).rejects.toThrow(
                InvalidCredentialsError
            );
            expect(mockRefreshTokenRepository.create).not.toHaveBeenCalled();
        });
    });

    describe('refreshTokens', () => {
        const validRefreshToken = 'valid-refresh-token';

        it('should return new token pair for valid refresh token', async () => {
            const futureDate = new Date(Date.now() + 1000 * 60 * 60 * 24); // 1 day from now
            mockRefreshTokenRepository.findByToken.mockResolvedValue({
                id: 'token-id',
                token: validRefreshToken,
                userId: mockUser.id,
                user: mockUser,
                expiresAt: futureDate,
                revoked: false,
                createdAt: new Date(),
            });
            mockUserRepository.findById.mockResolvedValue(mockUser);
            mockRefreshTokenRepository.create.mockResolvedValue({
                token: 'new-refresh-token',
            });

            const result = await userService.refreshTokens(validRefreshToken);

            expect(result.accessToken).toBeDefined();
            expect(result.refreshToken).toBe('new-refresh-token');
            expect(result.user.email).toBe(mockUser.email);
            expect(
                mockRefreshTokenRepository.revokeByToken
            ).toHaveBeenCalledWith(validRefreshToken);
        });

        it('should throw InvalidRefreshTokenError for invalid token', async () => {
            mockRefreshTokenRepository.findByToken.mockResolvedValue(null);

            await expect(
                userService.refreshTokens('invalid-token')
            ).rejects.toThrow(InvalidRefreshTokenError);
        });

        it('should throw UserNotFoundError if user no longer exists', async () => {
            const futureDate = new Date(Date.now() + 1000 * 60 * 60 * 24);
            mockRefreshTokenRepository.findByToken.mockResolvedValue({
                id: 'token-id',
                token: validRefreshToken,
                userId: 'deleted-user-id',
                user: mockUser, // This is a placeholder; findById will return null
                expiresAt: futureDate,
                revoked: false,
                createdAt: new Date(),
            });
            mockUserRepository.findById.mockResolvedValue(null);

            await expect(
                userService.refreshTokens(validRefreshToken)
            ).rejects.toThrow(UserNotFoundError);
        });
    });

    describe('logout', () => {
        it('should revoke the refresh token', async () => {
            const refreshToken = 'token-to-revoke';

            await userService.logout(refreshToken);

            expect(
                mockRefreshTokenRepository.revokeByToken
            ).toHaveBeenCalledWith(refreshToken);
        });
    });

    describe('logoutAll', () => {
        it('should revoke all refresh tokens for a user', async () => {
            const userId = 'user-id';

            await userService.logoutAll(userId);

            expect(
                mockRefreshTokenRepository.revokeAllForUser
            ).toHaveBeenCalledWith(userId);
        });
    });
});
