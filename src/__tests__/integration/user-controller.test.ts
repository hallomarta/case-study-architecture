import 'reflect-metadata';
import express, { type Express } from 'express';
import { Container } from 'inversify';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import type { User } from '../../entities/user';
import { TYPES } from '../../lib/types';
import { authMiddleware } from '../../middleware/auth.middleware';
import type { PasswordResetTokenRepository } from '../../repositories/password-reset-token-repository';
import type { RefreshTokenRepository } from '../../repositories/refresh-token-repository';
import type { UserRepository } from '../../repositories/user-repository';
import type { EmailService } from '../../services/email-service';
import type { EventBus } from '../../services/event-bus';
import type { PasswordManagerService } from '../../services/password-manager-service';
import { PasswordManagerServiceImpl } from '../../services/password-manager-service';
import { UserServiceImpl } from '../../services/user-service';

describe('User Controller Integration Tests', () => {
    let app: Express;
    let mockUserRepository: jest.Mocked<UserRepository>;
    let mockRefreshTokenRepository: jest.Mocked<RefreshTokenRepository>;
    let mockPasswordResetTokenRepository: jest.Mocked<PasswordResetTokenRepository>;
    let mockEmailService: jest.Mocked<EmailService>;
    let mockEventBus: jest.Mocked<EventBus>;
    let passwordManager: PasswordManagerService;
    let container: Container;

    const jwtSecret = process.env.JWT_SECRET || 'test-jwt-secret';

    const createMockUser = (overrides: Partial<User> = {}): User => ({
        id: 'test-uuid-123',
        email: 'test@example.com',
        password: 'hashedpassword.salt',
        firstName: 'John',
        lastName: 'Doe',
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        ...overrides,
    });

    beforeEach(async () => {
        // Create mock repository
        mockUserRepository = {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
        };

        mockRefreshTokenRepository = {
            create: jest
                .fn()
                .mockResolvedValue({ token: 'mock-refresh-token' }),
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

        // Use real password manager for integration tests
        passwordManager = new PasswordManagerServiceImpl();

        // Set up DI container
        container = new Container();
        container
            .bind<UserRepository>(TYPES.UserRepository)
            .toConstantValue(mockUserRepository);
        container
            .bind<RefreshTokenRepository>(TYPES.RefreshTokenRepository)
            .toConstantValue(mockRefreshTokenRepository);
        container
            .bind<PasswordResetTokenRepository>(
                TYPES.PasswordResetTokenRepository
            )
            .toConstantValue(mockPasswordResetTokenRepository);
        container
            .bind<EmailService>(TYPES.EmailService)
            .toConstantValue(mockEmailService);
        container.bind<EventBus>(TYPES.EventBus).toConstantValue(mockEventBus);
        container
            .bind<PasswordManagerService>(TYPES.PasswordManagerService)
            .toConstantValue(passwordManager);
        container.bind(TYPES.UserService).to(UserServiceImpl);

        // Create Express app with routes
        app = express();
        app.use(express.json());

        const userService = container.get<UserServiceImpl>(TYPES.UserService);

        // Register endpoint
        app.post('/users/register', async (req, res) => {
            try {
                const { email, password, firstName, lastName } = req.body;

                // Basic validation
                if (!email || !password || !firstName || !lastName) {
                    return res.status(400).json({
                        errors: [{ message: 'All fields are required' }],
                    });
                }

                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(email)) {
                    return res.status(400).json({
                        errors: [
                            { field: 'email', message: 'Invalid email format' },
                        ],
                    });
                }

                const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
                if (!passwordRegex.test(password)) {
                    return res.status(400).json({
                        errors: [
                            {
                                field: 'password',
                                message:
                                    'Password must be at least 8 characters with uppercase, lowercase, and number',
                            },
                        ],
                    });
                }

                const user = await userService.register({
                    email,
                    password,
                    firstName,
                    lastName,
                });
                return res.status(201).json(user);
            } catch (error) {
                if (
                    error instanceof Error &&
                    error.name === 'EmailAlreadyExistsError'
                ) {
                    return res.status(409).json({ error: error.message });
                }
                return res.status(500).json({ error: 'Internal server error' });
            }
        });

        // Login endpoint
        app.post('/users/login', async (req, res) => {
            try {
                const { email, password } = req.body;

                if (!email || !password) {
                    return res.status(400).json({
                        errors: [
                            { message: 'Email and password are required' },
                        ],
                    });
                }

                const result = await userService.authenticate({
                    email,
                    password,
                });
                return res.status(200).json(result);
            } catch (error) {
                if (
                    error instanceof Error &&
                    error.name === 'InvalidCredentialsError'
                ) {
                    return res.status(401).json({ error: error.message });
                }
                return res.status(500).json({ error: 'Internal server error' });
            }
        });

        // Refresh endpoint
        app.post('/users/refresh', async (req, res) => {
            try {
                const { refreshToken } = req.body;

                if (!refreshToken) {
                    return res.status(400).json({
                        errors: [{ message: 'Refresh token is required' }],
                    });
                }

                const result = await userService.refreshTokens(refreshToken);
                return res.status(200).json(result);
            } catch (error) {
                if (
                    error instanceof Error &&
                    error.name === 'InvalidRefreshTokenError'
                ) {
                    return res.status(401).json({ error: error.message });
                }
                return res.status(500).json({ error: 'Internal server error' });
            }
        });

        // Logout endpoint
        app.post('/users/logout', async (req, res) => {
            try {
                const { refreshToken } = req.body;

                if (!refreshToken) {
                    return res.status(400).json({
                        errors: [{ message: 'Refresh token is required' }],
                    });
                }

                await userService.logout(refreshToken);
                return res
                    .status(200)
                    .json({ message: 'Logged out successfully' });
            } catch {
                return res.status(500).json({ error: 'Internal server error' });
            }
        });

        // Profile endpoints with auth middleware
        app.get('/users/profile', authMiddleware, async (req, res) => {
            try {
                const userId = (req as { user?: { userId: string } }).user
                    ?.userId;
                if (!userId) {
                    return res.status(401).json({ error: 'Unauthorized' });
                }
                const user = await userService.getProfile(userId);
                return res.status(200).json(user);
            } catch (error) {
                if (
                    error instanceof Error &&
                    error.name === 'UserNotFoundError'
                ) {
                    return res.status(404).json({ error: error.message });
                }
                return res.status(500).json({ error: 'Internal server error' });
            }
        });

        app.put('/users/profile', authMiddleware, async (req, res) => {
            try {
                const userId = (req as { user?: { userId: string } }).user
                    ?.userId;
                if (!userId) {
                    return res.status(401).json({ error: 'Unauthorized' });
                }

                const { firstName, lastName } = req.body;
                if (!firstName && !lastName) {
                    return res.status(400).json({
                        errors: [
                            {
                                message:
                                    'At least one field must be provided for update',
                            },
                        ],
                    });
                }

                const user = await userService.updateProfile(userId, {
                    firstName,
                    lastName,
                });
                return res.status(200).json(user);
            } catch (error) {
                if (
                    error instanceof Error &&
                    error.name === 'UserNotFoundError'
                ) {
                    return res.status(404).json({ error: error.message });
                }
                return res.status(500).json({ error: 'Internal server error' });
            }
        });

        // Forgot password endpoint
        app.post('/users/forgot-password', async (req, res) => {
            try {
                const { email } = req.body;

                if (!email) {
                    return res.status(400).json({
                        errors: [{ message: 'Email is required' }],
                    });
                }

                await userService.requestPasswordReset(email);
                return res.status(200).json({
                    message:
                        'If the email exists, a password reset link will be sent',
                });
            } catch {
                return res.status(500).json({ error: 'Internal server error' });
            }
        });

        // Reset password endpoint
        app.post('/users/reset-password', async (req, res) => {
            try {
                const { token, password } = req.body;

                if (!token || !password) {
                    return res.status(400).json({
                        errors: [
                            { message: 'Token and password are required' },
                        ],
                    });
                }

                await userService.resetPassword({ token, password });
                return res.status(200).json({
                    message: 'Password has been reset successfully',
                });
            } catch (error) {
                if (
                    error instanceof Error &&
                    error.name === 'InvalidResetTokenError'
                ) {
                    return res.status(400).json({ error: error.message });
                }
                return res.status(500).json({ error: 'Internal server error' });
            }
        });

        // Change password endpoint (authenticated)
        app.put('/users/change-password', authMiddleware, async (req, res) => {
            try {
                const userId = (req as { user?: { userId: string } }).user
                    ?.userId;
                if (!userId) {
                    return res.status(401).json({ error: 'Unauthorized' });
                }

                const { currentPassword, newPassword } = req.body;
                if (!currentPassword || !newPassword) {
                    return res.status(400).json({
                        errors: [
                            {
                                message:
                                    'Current password and new password are required',
                            },
                        ],
                    });
                }

                await userService.changePassword(userId, {
                    currentPassword,
                    newPassword,
                });
                return res.status(200).json({
                    message: 'Password changed successfully',
                });
            } catch (error) {
                if (
                    error instanceof Error &&
                    error.name === 'InvalidCredentialsError'
                ) {
                    return res.status(401).json({ error: error.message });
                }
                if (
                    error instanceof Error &&
                    error.name === 'UserNotFoundError'
                ) {
                    return res.status(404).json({ error: error.message });
                }
                return res.status(500).json({ error: 'Internal server error' });
            }
        });
    });

    describe('POST /users/register', () => {
        it('should register a new user successfully', async () => {
            const userData = {
                email: 'test@example.com',
                password: 'Password123',
                firstName: 'John',
                lastName: 'Doe',
            };

            mockUserRepository.findByEmail.mockResolvedValue(null);
            mockUserRepository.create.mockImplementation(async (data) =>
                createMockUser({
                    email: data.email,
                    firstName: data.firstName,
                    lastName: data.lastName,
                    password: data.password,
                })
            );

            const response = await request(app)
                .post('/users/register')
                .send(userData);

            expect(response.status).toBe(201);
            expect(response.body.email).toBe(userData.email);
            expect(response.body).not.toHaveProperty('password');
        });

        it('should return 400 for invalid email format', async () => {
            const userData = {
                email: 'invalid-email',
                password: 'Password123',
                firstName: 'John',
                lastName: 'Doe',
            };

            const response = await request(app)
                .post('/users/register')
                .send(userData);

            expect(response.status).toBe(400);
            expect(response.body.errors).toBeDefined();
        });

        it('should return 400 for weak password', async () => {
            const userData = {
                email: 'test@example.com',
                password: 'weak',
                firstName: 'John',
                lastName: 'Doe',
            };

            const response = await request(app)
                .post('/users/register')
                .send(userData);

            expect(response.status).toBe(400);
            expect(response.body.errors).toBeDefined();
        });

        it('should return 409 for duplicate email', async () => {
            const userData = {
                email: 'test@example.com',
                password: 'Password123',
                firstName: 'John',
                lastName: 'Doe',
            };

            mockUserRepository.findByEmail.mockResolvedValue(createMockUser());

            const response = await request(app)
                .post('/users/register')
                .send(userData);

            expect(response.status).toBe(409);
            expect(response.body.error).toBe('Email already exists');
        });
    });

    describe('POST /users/login', () => {
        it('should login successfully and return tokens', async () => {
            const credentials = {
                email: 'test@example.com',
                password: 'Password123',
            };

            const hashedPassword = await passwordManager.toHash(
                credentials.password
            );
            const mockUser = createMockUser({ password: hashedPassword });
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            mockUserRepository.update.mockResolvedValue({
                ...mockUser,
                lastLoginAt: new Date(),
            });

            const response = await request(app)
                .post('/users/login')
                .send(credentials);

            expect(response.status).toBe(200);
            expect(response.body.accessToken).toBeDefined();
            expect(response.body.refreshToken).toBeDefined();
            expect(response.body.user).toBeDefined();
            expect(response.body.user).not.toHaveProperty('password');
        });

        it('should return 400 for missing credentials', async () => {
            const response = await request(app)
                .post('/users/login')
                .send({ email: 'test@example.com' });

            expect(response.status).toBe(400);
        });

        it('should return 401 for invalid credentials', async () => {
            const credentials = {
                email: 'test@example.com',
                password: 'WrongPassword123',
            };

            mockUserRepository.findByEmail.mockResolvedValue(null);

            const response = await request(app)
                .post('/users/login')
                .send(credentials);

            expect(response.status).toBe(401);
        });
    });

    describe('POST /users/refresh', () => {
        it('should return new tokens for valid refresh token', async () => {
            const mockUser = createMockUser();
            const futureDate = new Date(Date.now() + 1000 * 60 * 60 * 24);

            mockRefreshTokenRepository.findByToken.mockResolvedValue({
                id: 'token-id',
                token: 'valid-refresh-token',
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

            const response = await request(app)
                .post('/users/refresh')
                .send({ refreshToken: 'valid-refresh-token' });

            expect(response.status).toBe(200);
            expect(response.body.accessToken).toBeDefined();
            expect(response.body.refreshToken).toBe('new-refresh-token');
            expect(
                mockRefreshTokenRepository.revokeByToken
            ).toHaveBeenCalledWith('valid-refresh-token');
        });

        it('should return 401 for invalid refresh token', async () => {
            mockRefreshTokenRepository.findByToken.mockResolvedValue(null);

            const response = await request(app)
                .post('/users/refresh')
                .send({ refreshToken: 'invalid-token' });

            expect(response.status).toBe(401);
        });

        it('should return 400 when no refresh token provided', async () => {
            const response = await request(app).post('/users/refresh').send({});

            expect(response.status).toBe(400);
        });
    });

    describe('POST /users/logout', () => {
        it('should logout successfully', async () => {
            const response = await request(app)
                .post('/users/logout')
                .send({ refreshToken: 'token-to-revoke' });

            expect(response.status).toBe(200);
            expect(response.body.message).toBe('Logged out successfully');
            expect(
                mockRefreshTokenRepository.revokeByToken
            ).toHaveBeenCalledWith('token-to-revoke');
        });

        it('should return 400 when no refresh token provided', async () => {
            const response = await request(app).post('/users/logout').send({});

            expect(response.status).toBe(400);
        });
    });

    describe('GET /users/profile', () => {
        it('should return user profile with valid token', async () => {
            const mockUser = createMockUser();
            const token = jwt.sign(
                { userId: mockUser.id, email: mockUser.email },
                jwtSecret,
                { expiresIn: '1h' }
            );

            mockUserRepository.findById.mockResolvedValue(mockUser);

            const response = await request(app)
                .get('/users/profile')
                .set('Authorization', `Bearer ${token}`);

            expect(response.status).toBe(200);
            expect(response.body.email).toBe(mockUser.email);
            expect(response.body).not.toHaveProperty('password');
        });

        it('should return 401 without token', async () => {
            const response = await request(app).get('/users/profile');

            expect(response.status).toBe(401);
        });

        it('should return 401 with invalid token', async () => {
            const response = await request(app)
                .get('/users/profile')
                .set('Authorization', 'Bearer invalidtoken');

            expect(response.status).toBe(401);
        });
    });

    describe('PUT /users/profile', () => {
        it('should update user profile successfully', async () => {
            const mockUser = createMockUser();
            const token = jwt.sign(
                { userId: mockUser.id, email: mockUser.email },
                jwtSecret,
                { expiresIn: '1h' }
            );

            const updateData = { firstName: 'Jane', lastName: 'Smith' };
            mockUserRepository.update.mockResolvedValue({
                ...mockUser,
                ...updateData,
            });

            const response = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send(updateData);

            expect(response.status).toBe(200);
            expect(response.body.firstName).toBe(updateData.firstName);
            expect(response.body.lastName).toBe(updateData.lastName);
        });

        it('should return 400 when no update data provided', async () => {
            const mockUser = createMockUser();
            const token = jwt.sign(
                { userId: mockUser.id, email: mockUser.email },
                jwtSecret,
                { expiresIn: '1h' }
            );

            const response = await request(app)
                .put('/users/profile')
                .set('Authorization', `Bearer ${token}`)
                .send({});

            expect(response.status).toBe(400);
        });

        it('should return 401 without token', async () => {
            const response = await request(app)
                .put('/users/profile')
                .send({ firstName: 'Jane' });

            expect(response.status).toBe(401);
        });
    });

    describe('POST /users/forgot-password', () => {
        it('should return success for existing email', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(createMockUser());

            const response = await request(app)
                .post('/users/forgot-password')
                .send({ email: 'test@example.com' });

            expect(response.status).toBe(200);
            expect(response.body.message).toContain('If the email exists');
        });

        it('should return success for non-existent email (prevent enumeration)', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(null);

            const response = await request(app)
                .post('/users/forgot-password')
                .send({ email: 'nonexistent@example.com' });

            expect(response.status).toBe(200);
            expect(response.body.message).toContain('If the email exists');
        });

        it('should return 400 when email not provided', async () => {
            const response = await request(app)
                .post('/users/forgot-password')
                .send({});

            expect(response.status).toBe(400);
        });
    });

    describe('POST /users/reset-password', () => {
        it('should return 400 for invalid token', async () => {
            mockPasswordResetTokenRepository.findByToken.mockResolvedValue(
                null
            );

            const response = await request(app)
                .post('/users/reset-password')
                .send({ token: 'invalid-token', password: 'NewPassword123' });

            expect(response.status).toBe(400);
            expect(response.body.error).toBe('Invalid or expired reset token');
        });

        it('should succeed with valid token', async () => {
            const mockUser = createMockUser();
            const mockResetToken = {
                id: 'reset-token-id',
                token: 'hashed-token',
                userId: mockUser.id,
                user: mockUser,
                expiresAt: new Date(Date.now() + 3600000),
                used: false,
                createdAt: new Date(),
            };

            mockPasswordResetTokenRepository.findByToken.mockResolvedValue(
                mockResetToken
            );
            mockUserRepository.findById.mockResolvedValue(mockUser);
            mockUserRepository.update.mockResolvedValue({
                ...mockUser,
                password: 'new-hashed',
            });

            const response = await request(app)
                .post('/users/reset-password')
                .send({
                    token: 'valid-token',
                    password: 'NewPassword123',
                });

            expect(response.status).toBe(200);
            expect(response.body.message).toBe(
                'Password has been reset successfully'
            );
            expect(
                mockPasswordResetTokenRepository.markAsUsed
            ).toHaveBeenCalled();
        });

        it('should return 400 when token or password missing', async () => {
            const response = await request(app)
                .post('/users/reset-password')
                .send({ token: 'some-token' });

            expect(response.status).toBe(400);
        });
    });

    describe('PUT /users/change-password', () => {
        it('should change password successfully', async () => {
            const mockUser = createMockUser();
            const hashedPassword =
                await passwordManager.toHash('OldPassword123');
            mockUser.password = hashedPassword;

            const token = jwt.sign(
                { userId: mockUser.id, email: mockUser.email },
                jwtSecret,
                { expiresIn: '1h' }
            );

            mockUserRepository.findById.mockResolvedValue(mockUser);
            mockUserRepository.update.mockResolvedValue(mockUser);

            const response = await request(app)
                .put('/users/change-password')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    currentPassword: 'OldPassword123',
                    newPassword: 'NewPassword123',
                });

            expect(response.status).toBe(200);
            expect(response.body.message).toBe('Password changed successfully');
            expect(
                mockRefreshTokenRepository.revokeAllForUser
            ).toHaveBeenCalledWith(mockUser.id);
        });

        it('should return 401 for wrong current password', async () => {
            const mockUser = createMockUser();
            const token = jwt.sign(
                { userId: mockUser.id, email: mockUser.email },
                jwtSecret,
                { expiresIn: '1h' }
            );

            mockUserRepository.findById.mockResolvedValue(mockUser);

            const response = await request(app)
                .put('/users/change-password')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    currentPassword: 'WrongPassword123',
                    newPassword: 'NewPassword123',
                });

            expect(response.status).toBe(401);
        });

        it('should return 401 without token', async () => {
            const response = await request(app)
                .put('/users/change-password')
                .send({
                    currentPassword: 'OldPassword123',
                    newPassword: 'NewPassword123',
                });

            expect(response.status).toBe(401);
        });

        it('should return 400 when passwords not provided', async () => {
            const mockUser = createMockUser();
            const token = jwt.sign(
                { userId: mockUser.id, email: mockUser.email },
                jwtSecret,
                { expiresIn: '1h' }
            );

            const response = await request(app)
                .put('/users/change-password')
                .set('Authorization', `Bearer ${token}`)
                .send({});

            expect(response.status).toBe(400);
        });
    });
});
