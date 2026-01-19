import 'reflect-metadata';
import { UserServiceImpl } from '../user-service';
import { UserRepository } from '../../repositories/user-repository';
import { TokenRepository } from '../../repositories/token-repository';
import { PasswordManagerService } from '../password-manager-service';
import { JwtService } from '../jwt-service';
import { User } from '../../entities/user';
import { RefreshToken } from '../../entities/refresh-token';
import { 
    ValidationError, 
    ConflictError, 
    AuthenticationError,
    NotFoundError 
} from '../../lib/errors';
import { RegisterUserDto, UpdateProfileDto } from '../../lib/dtos';

describe('UserService', () => {
    let userService: UserServiceImpl;
    let mockUserRepository: jest.Mocked<UserRepository>;
    let mockTokenRepository: jest.Mocked<TokenRepository>;
    let mockPasswordManager: jest.Mocked<PasswordManagerService>;
    let mockJwtService: jest.Mocked<JwtService>;

    const mockUser: User = {
        id: 'test-user-id',
        email: 'test@example.com',
        password: 'hashed-password',
        firstName: 'John',
        lastName: 'Doe',
        createdAt: new Date(),
        updatedAt: new Date(),
    };

    const mockRefreshToken: RefreshToken = {
        id: 'token-id',
        token: 'hashed-refresh-token',
        userId: 'test-user-id',
        user: mockUser,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        revoked: false,
        revokedAt: null,
        createdAt: new Date(),
    };

    beforeEach(() => {
        mockUserRepository = {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
        } as jest.Mocked<UserRepository>;

        mockTokenRepository = {
            create: jest.fn(),
            findByToken: jest.fn(),
            revokeToken: jest.fn(),
            revokeAllUserTokens: jest.fn(),
            deleteExpiredTokens: jest.fn(),
        } as jest.Mocked<TokenRepository>;

        mockPasswordManager = {
            toHash: jest.fn(),
            compare: jest.fn(),
        } as jest.Mocked<PasswordManagerService>;

        mockJwtService = {
            generateAccessToken: jest.fn(),
            generateRefreshToken: jest.fn(),
            verifyAccessToken: jest.fn(),
            verifyRefreshToken: jest.fn(),
            hashToken: jest.fn(),
        } as jest.Mocked<JwtService>;

        userService = new UserServiceImpl(
            mockUserRepository,
            mockPasswordManager,
            mockJwtService,
            mockTokenRepository
        );
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('register', () => {
        const validRegistrationData: RegisterUserDto = {
            email: 'test@example.com',
            password: 'Test123!',
            firstName: 'John',
            lastName: 'Doe',
        };

        it('should successfully register a new user', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(null);
            mockPasswordManager.toHash.mockResolvedValue('hashed-password');
            mockUserRepository.create.mockResolvedValue(mockUser);

            const result = await userService.register(validRegistrationData);

            expect(result).toEqual(mockUser);
            expect(mockUserRepository.findByEmail).toHaveBeenCalledWith('test@example.com');
            expect(mockPasswordManager.toHash).toHaveBeenCalledWith('Test123!');
            expect(mockUserRepository.create).toHaveBeenCalledWith({
                email: 'test@example.com',
                password: 'hashed-password',
                firstName: 'John',
                lastName: 'Doe',
            });
        });

        it('should throw ConflictError if user already exists', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);

            await expect(
                userService.register(validRegistrationData)
            ).rejects.toThrow(ConflictError);

            expect(mockUserRepository.findByEmail).toHaveBeenCalledWith('test@example.com');
            expect(mockUserRepository.create).not.toHaveBeenCalled();
        });

        it('should throw ValidationError for invalid email', async () => {
            const invalidData: RegisterUserDto = {
                ...validRegistrationData,
                email: 'invalid-email',
            };

            await expect(
                userService.register(invalidData)
            ).rejects.toThrow(ValidationError);

            expect(mockUserRepository.findByEmail).not.toHaveBeenCalled();
        });

        it('should throw ValidationError for short password', async () => {
            const invalidData: RegisterUserDto = {
                ...validRegistrationData,
                password: 'short',
            };

            await expect(
                userService.register(invalidData)
            ).rejects.toThrow(ValidationError);
        });

        it('should throw ValidationError for password without uppercase', async () => {
            const invalidData: RegisterUserDto = {
                ...validRegistrationData,
                password: 'test123!',
            };

            await expect(
                userService.register(invalidData)
            ).rejects.toThrow(ValidationError);
        });

        it('should throw ValidationError for password without number', async () => {
            const invalidData: RegisterUserDto = {
                ...validRegistrationData,
                password: 'TestTest!',
            };

            await expect(
                userService.register(invalidData)
            ).rejects.toThrow(ValidationError);
        });

        it('should throw ValidationError for short first name', async () => {
            const invalidData: RegisterUserDto = {
                ...validRegistrationData,
                firstName: 'J',
            };

            await expect(
                userService.register(invalidData)
            ).rejects.toThrow(ValidationError);
        });
    });

    describe('authenticate', () => {
        it('should successfully authenticate user with correct credentials', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            mockPasswordManager.compare.mockResolvedValue(true);
            mockJwtService.generateAccessToken.mockReturnValue('test-access-token');
            mockJwtService.generateRefreshToken.mockReturnValue('test-refresh-token');
            mockJwtService.hashToken.mockReturnValue('hashed-refresh-token');
            mockTokenRepository.create.mockResolvedValue(mockRefreshToken);

            const result = await userService.authenticate('test@example.com', 'Test123!');

            expect(result.user).toEqual(mockUser);
            expect(result.accessToken).toBe('test-access-token');
            expect(result.refreshToken).toBe('test-refresh-token');
            expect(result.expiresAt).toBeDefined();
            expect(typeof result.expiresAt).toBe('number');

            const now = Math.floor(Date.now() / 1000);
            expect(result.expiresAt).toBeGreaterThan(now);
            expect(result.expiresAt).toBeLessThan(now + 1000);

            expect(mockUserRepository.findByEmail).toHaveBeenCalledWith('test@example.com');
            expect(mockPasswordManager.compare).toHaveBeenCalledWith(
                'hashed-password',
                'Test123!'
            );
            expect(mockJwtService.generateAccessToken).toHaveBeenCalledWith('test-user-id');
            expect(mockJwtService.generateRefreshToken).toHaveBeenCalledWith('test-user-id');
            expect(mockJwtService.hashToken).toHaveBeenCalledWith('test-refresh-token');
            expect(mockTokenRepository.create).toHaveBeenCalled();
        });

        it('should throw AuthenticationError if user not found', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(null);

            await expect(
                userService.authenticate('notfound@example.com', 'Test123!')
            ).rejects.toThrow(AuthenticationError);

            expect(mockUserRepository.findByEmail).toHaveBeenCalledWith('notfound@example.com');
            expect(mockPasswordManager.compare).not.toHaveBeenCalled();
        });

        it('should throw AuthenticationError if password is incorrect', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(mockUser);
            mockPasswordManager.compare.mockResolvedValue(false);

            await expect(
                userService.authenticate('test@example.com', 'WrongPassword!')
            ).rejects.toThrow(AuthenticationError);

            expect(mockUserRepository.findByEmail).toHaveBeenCalledWith('test@example.com');
            expect(mockPasswordManager.compare).toHaveBeenCalledWith(
                'hashed-password',
                'WrongPassword!'
            );
            expect(mockJwtService.generateAccessToken).not.toHaveBeenCalled();
        });

        it('should throw ValidationError if email is missing', async () => {
            await expect(
                userService.authenticate('', 'Test123!')
            ).rejects.toThrow(ValidationError);

            expect(mockUserRepository.findByEmail).not.toHaveBeenCalled();
        });

        it('should throw ValidationError if password is missing', async () => {
            await expect(
                userService.authenticate('test@example.com', '')
            ).rejects.toThrow(ValidationError);

            expect(mockUserRepository.findByEmail).not.toHaveBeenCalled();
        });
    });

    describe('refreshAccessToken', () => {
        it('should successfully refresh access token with valid refresh token', async () => {
            mockJwtService.verifyRefreshToken.mockReturnValue({ userId: 'test-user-id' });
            mockJwtService.hashToken.mockReturnValue('hashed-refresh-token');
            mockTokenRepository.findByToken.mockResolvedValue(mockRefreshToken);
            mockJwtService.generateAccessToken.mockReturnValue('new-access-token');

            const result = await userService.refreshAccessToken('test-refresh-token');

            expect(result.accessToken).toBe('new-access-token');
            expect(result.expiresAt).toBeDefined();
            expect(typeof result.expiresAt).toBe('number');

            const now = Math.floor(Date.now() / 1000);
            expect(result.expiresAt).toBeGreaterThan(now);

            expect(mockJwtService.verifyRefreshToken).toHaveBeenCalledWith('test-refresh-token');
            expect(mockJwtService.hashToken).toHaveBeenCalledWith('test-refresh-token');
            expect(mockTokenRepository.findByToken).toHaveBeenCalledWith('hashed-refresh-token');
            expect(mockJwtService.generateAccessToken).toHaveBeenCalledWith('test-user-id');
        });

        it('should throw AuthenticationError for invalid refresh token', async () => {
            mockJwtService.verifyRefreshToken.mockImplementation(() => {
                throw new Error('Invalid token');
            });

            await expect(
                userService.refreshAccessToken('invalid-token')
            ).rejects.toThrow(AuthenticationError);

            expect(mockTokenRepository.findByToken).not.toHaveBeenCalled();
        });

        it('should throw AuthenticationError for revoked refresh token', async () => {
            mockJwtService.verifyRefreshToken.mockReturnValue({ userId: 'test-user-id' });
            mockJwtService.hashToken.mockReturnValue('hashed-refresh-token');
            mockTokenRepository.findByToken.mockResolvedValue(null);

            await expect(
                userService.refreshAccessToken('test-refresh-token')
            ).rejects.toThrow(AuthenticationError);

            expect(mockJwtService.generateAccessToken).not.toHaveBeenCalled();
        });

        it('should throw AuthenticationError for expired refresh token', async () => {
            const expiredToken = {
                ...mockRefreshToken,
                expiresAt: new Date(Date.now() - 1000),
            };

            mockJwtService.verifyRefreshToken.mockReturnValue({ userId: 'test-user-id' });
            mockJwtService.hashToken.mockReturnValue('hashed-refresh-token');
            mockTokenRepository.findByToken.mockResolvedValue(expiredToken);

            await expect(
                userService.refreshAccessToken('test-refresh-token')
            ).rejects.toThrow(AuthenticationError);

            expect(mockJwtService.generateAccessToken).not.toHaveBeenCalled();
        });
    });

    describe('logout', () => {
        it('should successfully revoke refresh token', async () => {
            mockJwtService.hashToken.mockReturnValue('hashed-refresh-token');
            mockTokenRepository.revokeToken.mockResolvedValue(undefined);

            await userService.logout('test-refresh-token');

            expect(mockJwtService.hashToken).toHaveBeenCalledWith('test-refresh-token');
            expect(mockTokenRepository.revokeToken).toHaveBeenCalledWith('hashed-refresh-token');
        });
    });

    describe('logoutAllDevices', () => {
        it('should successfully revoke all user tokens', async () => {
            mockTokenRepository.revokeAllUserTokens.mockResolvedValue(undefined);

            await userService.logoutAllDevices('test-user-id');

            expect(mockTokenRepository.revokeAllUserTokens).toHaveBeenCalledWith('test-user-id');
        });
    });

    describe('getProfile', () => {
        it('should return user profile if user exists', async () => {
            mockUserRepository.findById.mockResolvedValue(mockUser);

            const result = await userService.getProfile('test-user-id');

            expect(result).toEqual(mockUser);
            expect(mockUserRepository.findById).toHaveBeenCalledWith('test-user-id');
        });

        it('should throw NotFoundError if user does not exist', async () => {
            mockUserRepository.findById.mockResolvedValue(null);

            await expect(
                userService.getProfile('non-existent-id')
            ).rejects.toThrow(NotFoundError);

            expect(mockUserRepository.findById).toHaveBeenCalledWith('non-existent-id');
        });
    });

    describe('updateProfile', () => {
        it('should successfully update user profile', async () => {
            const updateData: UpdateProfileDto = {
                firstName: 'Jane',
                lastName: 'Smith',
            };
            const updatedUser = { ...mockUser, ...updateData };

            mockUserRepository.findById.mockResolvedValue(mockUser);
            mockUserRepository.update.mockResolvedValue(updatedUser);

            const result = await userService.updateProfile('test-user-id', updateData);

            expect(result).toEqual(updatedUser);
            expect(mockUserRepository.findById).toHaveBeenCalledWith('test-user-id');
            expect(mockUserRepository.update).toHaveBeenCalledWith('test-user-id', {
                firstName: 'Jane',
                lastName: 'Smith',
            });
        });

        it('should throw NotFoundError if user does not exist', async () => {
            mockUserRepository.findById.mockResolvedValue(null);

            await expect(
                userService.updateProfile('non-existent-id', { firstName: 'Jane' })
            ).rejects.toThrow(NotFoundError);

            expect(mockUserRepository.findById).toHaveBeenCalledWith('non-existent-id');
            expect(mockUserRepository.update).not.toHaveBeenCalled();
        });

        it('should throw ValidationError for short first name', async () => {
            mockUserRepository.findById.mockResolvedValue(mockUser);

            await expect(
                userService.updateProfile('test-user-id', { firstName: 'J' })
            ).rejects.toThrow(ValidationError);

            expect(mockUserRepository.update).not.toHaveBeenCalled();
        });

        it('should throw NotFoundError if update returns null', async () => {
            mockUserRepository.findById.mockResolvedValue(mockUser);
            mockUserRepository.update.mockResolvedValue(null);

            await expect(
                userService.updateProfile('test-user-id', { firstName: 'Jane' })
            ).rejects.toThrow(NotFoundError);
        });
    });
});
