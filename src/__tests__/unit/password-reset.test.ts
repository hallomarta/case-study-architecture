import type { User } from '../../entities/user';
import type { PasswordResetTokenRepository } from '../../repositories/password-reset-token-repository';
import type { RefreshTokenRepository } from '../../repositories/refresh-token-repository';
import type { UserRepository } from '../../repositories/user-repository';
import type { EmailService } from '../../services/email-service';
import type { EventBus } from '../../services/event-bus';
import type { PasswordManagerService } from '../../services/password-manager-service';
import {
    InvalidCredentialsError,
    InvalidResetTokenError,
    UserNotFoundError,
    UserServiceImpl,
} from '../../services/user-service';

describe('Password Reset Functionality', () => {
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

    describe('requestPasswordReset', () => {
        it('should succeed silently for existing user', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);

            // Should not throw
            await expect(
                userService.requestPasswordReset('test@example.com')
            ).resolves.toBeUndefined();

            expect(mockUserRepository.findByEmail).toHaveBeenCalledWith(
                'test@example.com'
            );
        });

        it('should succeed silently for non-existent user (prevent enumeration)', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(null);

            // Should not throw - always succeeds to prevent email enumeration
            await expect(
                userService.requestPasswordReset('nonexistent@example.com')
            ).resolves.toBeUndefined();
        });
    });

    describe('resetPassword', () => {
        it('should throw InvalidResetTokenError for invalid token', async () => {
            mockPasswordResetTokenRepository.findByToken.mockResolvedValue(
                null
            );

            await expect(
                userService.resetPassword({
                    token: 'invalid-token',
                    password: 'NewPassword123',
                })
            ).rejects.toThrow(InvalidResetTokenError);
        });

        it('should succeed with valid token', async () => {
            const mockResetToken = {
                id: 'reset-token-id',
                token: 'hashed-token',
                userId: mockUser.id,
                user: mockUser,
                expiresAt: new Date(Date.now() + 3600000), // 1 hour from now
                used: false,
                createdAt: new Date(),
            };

            mockPasswordResetTokenRepository.findByToken.mockResolvedValue(
                mockResetToken
            );
            mockUserRepository.findById.mockResolvedValue(mockUser);
            mockPasswordManager.toHash.mockResolvedValue('new-hashed-password');
            mockUserRepository.update.mockResolvedValue({
                ...mockUser,
                password: 'new-hashed-password',
            });

            await expect(
                userService.resetPassword({
                    token: 'valid-token',
                    password: 'NewPassword123',
                })
            ).resolves.toBeUndefined();

            expect(
                mockPasswordResetTokenRepository.markAsUsed
            ).toHaveBeenCalledWith('valid-token');
            expect(
                mockRefreshTokenRepository.revokeAllForUser
            ).toHaveBeenCalledWith(mockUser.id);
        });

        it('should throw InvalidResetTokenError if user not found', async () => {
            const mockResetToken = {
                id: 'reset-token-id',
                token: 'hashed-token',
                userId: 'non-existent-user',
                user: mockUser, // This will be overridden by findById returning null
                expiresAt: new Date(Date.now() + 3600000),
                used: false,
                createdAt: new Date(),
            };

            mockPasswordResetTokenRepository.findByToken.mockResolvedValue(
                mockResetToken
            );
            mockUserRepository.findById.mockResolvedValue(null);

            await expect(
                userService.resetPassword({
                    token: 'valid-token',
                    password: 'NewPassword123',
                })
            ).rejects.toThrow(InvalidResetTokenError);
        });
    });

    describe('changePassword', () => {
        const changeData = {
            currentPassword: 'OldPassword123',
            newPassword: 'NewPassword123',
        };

        it('should change password successfully with valid current password', async () => {
            mockUserRepository.findById.mockResolvedValue(mockUser);
            mockPasswordManager.compare.mockResolvedValue(true);
            mockPasswordManager.toHash.mockResolvedValue(
                'newhashedpassword.salt'
            );
            mockUserRepository.update.mockResolvedValue({
                ...mockUser,
                password: 'newhashedpassword.salt',
            });

            await expect(
                userService.changePassword(mockUser.id, changeData)
            ).resolves.toBeUndefined();

            expect(mockPasswordManager.compare).toHaveBeenCalledWith(
                mockUser.password,
                changeData.currentPassword
            );
            expect(mockPasswordManager.toHash).toHaveBeenCalledWith(
                changeData.newPassword
            );
            expect(mockUserRepository.update).toHaveBeenCalledWith(
                mockUser.id,
                { password: 'newhashedpassword.salt' }
            );
            // Should revoke all refresh tokens for security
            expect(
                mockRefreshTokenRepository.revokeAllForUser
            ).toHaveBeenCalledWith(mockUser.id);
        });

        it('should throw UserNotFoundError for non-existent user', async () => {
            mockUserRepository.findById.mockResolvedValue(null);

            await expect(
                userService.changePassword('non-existent-id', changeData)
            ).rejects.toThrow(UserNotFoundError);
        });

        it('should throw InvalidCredentialsError for wrong current password', async () => {
            mockUserRepository.findById.mockResolvedValue(mockUser);
            mockPasswordManager.compare.mockResolvedValue(false);

            await expect(
                userService.changePassword(mockUser.id, changeData)
            ).rejects.toThrow(InvalidCredentialsError);

            // Should not update password or revoke tokens
            expect(mockUserRepository.update).not.toHaveBeenCalled();
            expect(
                mockRefreshTokenRepository.revokeAllForUser
            ).not.toHaveBeenCalled();
        });
    });
});
