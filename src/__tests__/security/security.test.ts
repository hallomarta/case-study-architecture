import jwt from 'jsonwebtoken';
import type { User } from '../../entities/user';
import type { PasswordResetTokenRepository } from '../../repositories/password-reset-token-repository';
import type { RefreshTokenRepository } from '../../repositories/refresh-token-repository';
import type { UserRepository } from '../../repositories/user-repository';
import type { EmailService } from '../../services/email-service';
import type { EventBus } from '../../services/event-bus';
import type { PasswordManagerService } from '../../services/password-manager-service';
import { PasswordManagerServiceImpl } from '../../services/password-manager-service';
import { UserServiceImpl } from '../../services/user-service';

describe('Security Tests', () => {
    const jwtSecret = process.env.JWT_SECRET || 'test-jwt-secret';

    describe('Password Security', () => {
        let passwordManager: PasswordManagerServiceImpl;

        beforeEach(() => {
            passwordManager = new PasswordManagerServiceImpl();
        });

        it('should never store passwords in plain text', async () => {
            const plainPassword = 'MySecurePassword123';
            const hashedPassword = await passwordManager.toHash(plainPassword);

            // Hash should not contain the plain password
            expect(hashedPassword).not.toContain(plainPassword);
            // Hash should be significantly different from input
            expect(hashedPassword.length).toBeGreaterThan(plainPassword.length);
        });

        it('should use unique salts for each hash (rainbow table protection)', async () => {
            const password = 'SamePassword123';

            const hash1 = await passwordManager.toHash(password);
            const hash2 = await passwordManager.toHash(password);
            const hash3 = await passwordManager.toHash(password);

            // All hashes should be different due to unique salts
            expect(hash1).not.toBe(hash2);
            expect(hash2).not.toBe(hash3);
            expect(hash1).not.toBe(hash3);

            // But all should still validate correctly
            expect(await passwordManager.compare(hash1, password)).toBe(true);
            expect(await passwordManager.compare(hash2, password)).toBe(true);
            expect(await passwordManager.compare(hash3, password)).toBe(true);
        });

        it('should reject similar but not exact passwords', async () => {
            const password = 'MyPassword123';
            const hash = await passwordManager.toHash(password);

            // Test similar passwords that should fail
            expect(await passwordManager.compare(hash, 'MyPassword124')).toBe(
                false
            );
            expect(await passwordManager.compare(hash, 'mypassword123')).toBe(
                false
            );
            expect(await passwordManager.compare(hash, 'MyPassword123 ')).toBe(
                false
            );
            expect(await passwordManager.compare(hash, ' MyPassword123')).toBe(
                false
            );
        });

        it('should handle empty and null-like inputs safely', async () => {
            const hash = await passwordManager.toHash('ValidPassword123');

            expect(await passwordManager.compare(hash, '')).toBe(false);
            expect(await passwordManager.compare('', 'anypassword')).toBe(
                false
            );
            expect(await passwordManager.compare('.', 'anypassword')).toBe(
                false
            );
        });
    });

    describe('JWT Security', () => {
        let userService: UserServiceImpl;
        let mockUserRepository: jest.Mocked<UserRepository>;
        let mockPasswordManager: jest.Mocked<PasswordManagerService>;
        let mockRefreshTokenRepository: jest.Mocked<RefreshTokenRepository>;
        let mockPasswordResetTokenRepository: jest.Mocked<PasswordResetTokenRepository>;
        let mockEmailService: jest.Mocked<EmailService>;
        let mockEventBus: jest.Mocked<EventBus>;

        const mockUser: User = {
            id: 'user-uuid-123',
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
                create: jest
                    .fn()
                    .mockResolvedValue({ token: 'mock-refresh-token' }),
                findByToken: jest.fn(),
                revokeByToken: jest.fn(),
                revokeAllForUser: jest.fn(),
            };

            mockPasswordResetTokenRepository = {
                create: jest
                    .fn()
                    .mockResolvedValue({ token: 'mock-reset-token' }),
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

        it('should not include sensitive data in JWT payload', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            mockPasswordManager.compare.mockResolvedValue(true);
            mockUserRepository.update.mockResolvedValue({
                ...mockUser,
                lastLoginAt: new Date(),
            });

            const result = await userService.authenticate({
                email: 'test@example.com',
                password: 'Password123',
            });

            const decoded = jwt.decode(result.accessToken) as Record<
                string,
                unknown
            >;

            // Should NOT contain sensitive data
            expect(decoded).not.toHaveProperty('password');
            expect(decoded).not.toHaveProperty('firstName');
            expect(decoded).not.toHaveProperty('lastName');

            // Should only contain minimal required claims
            expect(decoded).toHaveProperty('userId');
            expect(decoded).toHaveProperty('email');
            expect(decoded).toHaveProperty('iat');
            expect(decoded).toHaveProperty('exp');

            // Verify no extra properties beyond expected
            const expectedKeys = ['userId', 'email', 'iat', 'exp'];
            const actualKeys = Object.keys(decoded);
            expect(actualKeys.sort()).toEqual(expectedKeys.sort());
        });

        it('should set proper expiration time', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            mockPasswordManager.compare.mockResolvedValue(true);
            mockUserRepository.update.mockResolvedValue({
                ...mockUser,
                lastLoginAt: new Date(),
            });

            const beforeAuth = Math.floor(Date.now() / 1000);

            const result = await userService.authenticate({
                email: 'test@example.com',
                password: 'Password123',
            });

            const decoded = jwt.decode(result.accessToken) as {
                iat: number;
                exp: number;
            };

            const expectedExpiration = parseInt(
                process.env.JWT_EXPIRES_IN || '3600',
                10
            );

            // Token should expire within expected time window
            const tokenLifetime = decoded.exp - decoded.iat;
            expect(tokenLifetime).toBe(expectedExpiration);

            // iat should be close to current time
            expect(decoded.iat).toBeGreaterThanOrEqual(beforeAuth);
            expect(decoded.iat).toBeLessThanOrEqual(
                Math.floor(Date.now() / 1000) + 1
            );
        });

        it('should reject tokens signed with wrong secret', () => {
            const fakeToken = jwt.sign(
                { userId: 'fake-id', email: 'fake@example.com' },
                'wrong-secret',
                { expiresIn: '1h' }
            );

            expect(() => {
                jwt.verify(fakeToken, jwtSecret);
            }).toThrow(jwt.JsonWebTokenError);
        });

        it('should reject tampered tokens', () => {
            const validToken = jwt.sign(
                { userId: 'user-id', email: 'user@example.com' },
                jwtSecret,
                { expiresIn: '1h' }
            );

            // Tamper with the payload (middle part of JWT)
            const parts = validToken.split('.');
            const tamperedPayload = Buffer.from(
                JSON.stringify({
                    userId: 'admin-id',
                    email: 'admin@example.com',
                })
            ).toString('base64url');
            const tamperedToken = `${parts[0]}.${tamperedPayload}.${parts[2]}`;

            expect(() => {
                jwt.verify(tamperedToken, jwtSecret);
            }).toThrow(jwt.JsonWebTokenError);
        });

        it('should reject expired tokens', () => {
            const expiredToken = jwt.sign(
                { userId: 'user-id', email: 'user@example.com' },
                jwtSecret,
                { expiresIn: -10 } // Already expired
            );

            expect(() => {
                jwt.verify(expiredToken, jwtSecret);
            }).toThrow(jwt.TokenExpiredError);
        });
    });

    describe('User Response Security', () => {
        let userService: UserServiceImpl;
        let mockUserRepository: jest.Mocked<UserRepository>;
        let mockPasswordManager: jest.Mocked<PasswordManagerService>;
        let mockRefreshTokenRepository: jest.Mocked<RefreshTokenRepository>;
        let mockPasswordResetTokenRepository: jest.Mocked<PasswordResetTokenRepository>;
        let mockEmailService: jest.Mocked<EmailService>;
        let mockEventBus: jest.Mocked<EventBus>;

        const mockUser: User = {
            id: 'user-uuid-123',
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
                create: jest
                    .fn()
                    .mockResolvedValue({ token: 'mock-refresh-token' }),
                findByToken: jest.fn(),
                revokeByToken: jest.fn(),
                revokeAllForUser: jest.fn(),
            };

            mockPasswordResetTokenRepository = {
                create: jest
                    .fn()
                    .mockResolvedValue({ token: 'mock-reset-token' }),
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

        it('should never return password hash in register response', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(null);
            mockPasswordManager.toHash.mockResolvedValue('hashed.salt');
            mockUserRepository.create.mockResolvedValue(mockUser);

            const result = await userService.register({
                email: 'test@example.com',
                password: 'Password123',
                firstName: 'John',
                lastName: 'Doe',
            });

            expect(result).not.toHaveProperty('password');
            expect(JSON.stringify(result)).not.toContain('hashedpassword');
            expect(JSON.stringify(result)).not.toContain('salt');
        });

        it('should never return password hash in authenticate response', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            mockPasswordManager.compare.mockResolvedValue(true);
            mockUserRepository.update.mockResolvedValue({
                ...mockUser,
                lastLoginAt: new Date(),
            });

            const result = await userService.authenticate({
                email: 'test@example.com',
                password: 'Password123',
            });

            expect(result.user).not.toHaveProperty('password');
            expect(JSON.stringify(result.user)).not.toContain('hashedpassword');
        });

        it('should never return password hash in getProfile response', async () => {
            mockUserRepository.findById.mockResolvedValue(mockUser);

            const result = await userService.getProfile('user-uuid-123');

            expect(result).not.toHaveProperty('password');
            expect(JSON.stringify(result)).not.toContain('hashedpassword');
        });

        it('should never return password hash in updateProfile response', async () => {
            mockUserRepository.update.mockResolvedValue({
                ...mockUser,
                firstName: 'Jane',
            });

            const result = await userService.updateProfile('user-uuid-123', {
                firstName: 'Jane',
            });

            expect(result).not.toHaveProperty('password');
            expect(JSON.stringify(result)).not.toContain('hashedpassword');
        });
    });

    describe('Input Validation Security', () => {
        it('should enforce minimum password complexity', () => {
            const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

            // Should fail - too short
            expect(passwordRegex.test('Abc123')).toBe(false);

            // Should fail - no uppercase
            expect(passwordRegex.test('abcdefgh1')).toBe(false);

            // Should fail - no lowercase
            expect(passwordRegex.test('ABCDEFGH1')).toBe(false);

            // Should fail - no number
            expect(passwordRegex.test('Abcdefghi')).toBe(false);

            // Should pass - meets all requirements
            expect(passwordRegex.test('Abcdefgh1')).toBe(true);
            expect(passwordRegex.test('SecurePass123')).toBe(true);
        });

        it('should validate email format', () => {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            // Should fail
            expect(emailRegex.test('notanemail')).toBe(false);
            expect(emailRegex.test('missing@domain')).toBe(false);
            expect(emailRegex.test('@nodomain.com')).toBe(false);
            expect(emailRegex.test('spaces in@email.com')).toBe(false);

            // Should pass
            expect(emailRegex.test('valid@email.com')).toBe(true);
            expect(emailRegex.test('user.name@domain.org')).toBe(true);
        });
    });
});
