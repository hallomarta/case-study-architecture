import 'reflect-metadata';
import { UserServiceImpl } from '../user-service';
import { UserRepository } from '../../repositories/user-repository';
import { PasswordManagerService } from '../password-manager-service';
import { JwtService } from '../jwt-service';
import { User } from '../../entities/user';
import { 
    ValidationError, 
    ConflictError, 
    AuthenticationError,
    NotFoundError 
} from '../../lib/errors';

describe('UserService', () => {
    let userService: UserServiceImpl;
    let mockUserRepository: jest.Mocked<UserRepository>;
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

    beforeEach(() => {
        mockUserRepository = {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            create: jest.fn(),
            update: jest.fn(),
        } as jest.Mocked<UserRepository>;

        mockPasswordManager = {
            toHash: jest.fn(),
            compare: jest.fn(),
        } as jest.Mocked<PasswordManagerService>;

        mockJwtService = {
            generateAccessToken: jest.fn(),
            verifyAccessToken: jest.fn(),
        } as jest.Mocked<JwtService>;
        userService = new UserServiceImpl(
            mockUserRepository,
            mockPasswordManager,
            mockJwtService
        );
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('register', () => {
        const validRegistrationData = {
            email: 'test@example.com',
            password: 'Test123!',
            firstName: 'John',
            lastName: 'Doe',
        };

        it('should successfully register a new user', async () => {
            mockUserRepository.findByEmail.mockResolvedValue(null); // User doesn't exist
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
            const invalidData = {
                ...validRegistrationData,
                email: 'invalid-email',
            };

            await expect(
                userService.register(invalidData)
            ).rejects.toThrow(ValidationError);
            expect(mockUserRepository.findByEmail).not.toHaveBeenCalled();
        });

        it('should throw ValidationError for short password', async () => {
            const invalidData = {
                ...validRegistrationData,
                password: 'short',
            };

            await expect(
                userService.register(invalidData)
            ).rejects.toThrow(ValidationError);
        });

        it('should throw ValidationError for password without uppercase', async () => {
            const invalidData = {
                ...validRegistrationData,
                password: 'test123!',
            };

            await expect(
                userService.register(invalidData)
            ).rejects.toThrow(ValidationError);
        });

        it('should throw ValidationError for password without number', async () => {
            const invalidData = {
                ...validRegistrationData,
                password: 'TestTest!',
            };
            await expect(
                userService.register(invalidData)
            ).rejects.toThrow(ValidationError);
        });

        it('should throw ValidationError for short first name', async () => {
            const invalidData = {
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
            mockJwtService.generateAccessToken.mockReturnValue('test-jwt-token');
            const result = await userService.authenticate('test@example.com', 'Test123!');
            expect(result).toEqual({
                user: mockUser,
                token: 'test-jwt-token',
            });
            expect(mockUserRepository.findByEmail).toHaveBeenCalledWith('test@example.com');
            expect(mockPasswordManager.compare).toHaveBeenCalledWith(
                'hashed-password',
                'Test123!'
            );
            expect(mockJwtService.generateAccessToken).toHaveBeenCalledWith('test-user-id');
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
            const updateData = {
                firstName: 'Jane',
                lastName: 'Smith',
            };
            const updatedUser = { ...mockUser, ...updateData };

            mockUserRepository.findById.mockResolvedValue(mockUser);
            mockUserRepository.update.mockResolvedValue(updatedUser);

            const result = await userService.updateProfile('test-user-id', updateData);
            expect(result).toEqual(updatedUser);
            expect(mockUserRepository.findById).toHaveBeenCalledWith('test-user-id');
            expect(mockUserRepository.update).toHaveBeenCalledWith('test-user-id', updateData);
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
