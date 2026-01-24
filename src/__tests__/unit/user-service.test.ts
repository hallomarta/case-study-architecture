import jwt from 'jsonwebtoken';
import type { User } from '../../entities/user';
import type { PasswordResetTokenRepository } from '../../repositories/password-reset-token-repository';
import type { RefreshTokenRepository } from '../../repositories/refresh-token-repository';
import type { UserRepository } from '../../repositories/user-repository';
import type { EmailService } from '../../services/email-service';
import type { EventBus } from '../../services/event-bus';
import type { PasswordManagerService } from '../../services/password-manager-service';
import {
    EmailAlreadyExistsError,
    InvalidCredentialsError,
    UserNotFoundError,
    UserServiceImpl,
} from '../../services/user-service';

describe('UserService', () => {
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

    describe('register', () => {
        const registerData = {
            email: 'test@example.com',
            password: 'Password123',
            firstName: 'John',
            lastName: 'Doe',
        };

        it('should register a new user successfully', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(null);
            mockPasswordManager.toHash.mockResolvedValue('hashedpassword.salt');
            mockUserRepository.create.mockResolvedValue(mockUser);

            const result = await userService.register(registerData);

            expect(mockUserRepository.findByEmail).toHaveBeenCalledWith(
                registerData.email
            );
            expect(mockPasswordManager.toHash).toHaveBeenCalledWith(
                registerData.password
            );
            expect(mockUserRepository.create).toHaveBeenCalled();
            expect(result).not.toHaveProperty('password');
            expect(result.email).toBe(mockUser.email);
        });

        it('should throw EmailAlreadyExistsError for duplicate email', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);

            await expect(userService.register(registerData)).rejects.toThrow(
                EmailAlreadyExistsError
            );
        });
    });

    describe('authenticate', () => {
        const credentials = {
            email: 'test@example.com',
            password: 'Password123',
        };

        it('should authenticate user and return tokens', async () => {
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

            expect(result.user).not.toHaveProperty('password');
            expect(result.user.email).toBe(mockUser.email);
            expect(result.accessToken).toBeDefined();
            expect(result.refreshToken).toBe('refresh-token-123');

            // Verify access token is valid
            const decoded = jwt.verify(
                result.accessToken,
                process.env.JWT_SECRET || 'test-jwt-secret'
            ) as { userId: string; email: string };
            expect(decoded.userId).toBe(mockUser.id);
            expect(decoded.email).toBe(mockUser.email);
        });

        it('should throw InvalidCredentialsError for non-existent email', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(null);

            await expect(userService.authenticate(credentials)).rejects.toThrow(
                InvalidCredentialsError
            );
        });

        it('should throw InvalidCredentialsError for wrong password', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            mockPasswordManager.compare.mockResolvedValue(false);

            await expect(userService.authenticate(credentials)).rejects.toThrow(
                InvalidCredentialsError
            );
        });

        it('should update lastLoginAt on successful authentication', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            mockPasswordManager.compare.mockResolvedValue(true);
            mockRefreshTokenRepository.create.mockResolvedValue({
                token: 'refresh-token-123',
            });
            const mockLoginTime = new Date();
            mockUserRepository.update.mockResolvedValue({
                ...mockUser,
                lastLoginAt: mockLoginTime,
            });

            const beforeLogin = new Date();
            const result = await userService.authenticate(credentials);
            const afterLogin = new Date();

            // Verify update was called with lastLoginAt
            expect(mockUserRepository.update).toHaveBeenCalledWith(
                mockUser.id,
                expect.objectContaining({ lastLoginAt: expect.any(Date) })
            );

            // Verify the returned user has lastLoginAt set
            expect(result.user.lastLoginAt).toBeDefined();
            const returnedLoginTime = new Date(result.user.lastLoginAt as Date);
            expect(returnedLoginTime.getTime()).toBeGreaterThanOrEqual(
                beforeLogin.getTime()
            );
            expect(returnedLoginTime.getTime()).toBeLessThanOrEqual(
                afterLogin.getTime()
            );
        });
    });

    describe('getProfile', () => {
        it('should return user profile without password', async () => {
            mockUserRepository.findById.mockResolvedValue(mockUser);

            const result = await userService.getProfile(mockUser.id);

            expect(result).not.toHaveProperty('password');
            expect(result.id).toBe(mockUser.id);
            expect(result.email).toBe(mockUser.email);
        });

        it('should throw UserNotFoundError for non-existent user', async () => {
            mockUserRepository.findById.mockResolvedValue(null);

            await expect(
                userService.getProfile('non-existent-id')
            ).rejects.toThrow(UserNotFoundError);
        });
    });

    describe('updateProfile', () => {
        const updateData = {
            firstName: 'Jane',
            lastName: 'Smith',
        };

        it('should update user profile successfully', async () => {
            const updatedUser = { ...mockUser, ...updateData };
            mockUserRepository.update.mockResolvedValue(updatedUser);

            const result = await userService.updateProfile(
                mockUser.id,
                updateData
            );

            expect(result).not.toHaveProperty('password');
            expect(result.firstName).toBe(updateData.firstName);
            expect(result.lastName).toBe(updateData.lastName);
        });

        it('should throw UserNotFoundError for non-existent user', async () => {
            mockUserRepository.update.mockResolvedValue(null);

            await expect(
                userService.updateProfile('non-existent-id', updateData)
            ).rejects.toThrow(UserNotFoundError);
        });
    });
});
