import { injectable, inject } from 'inversify';
import * as jwt from 'jsonwebtoken';
import { User } from '../entities/user';
import {
    UserRepository,
    CreateUserDto,
    UpdateUserDto,
} from '../repositories/user-repository';
import {
    PasswordManagerService,
} from './password-manager-service';

// DTOs
export interface RegisterUserDto {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
}

export interface PublicUserDto {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface UpdateProfileDto {
    firstName?: string;
    lastName?: string;
}

// Custom Error Classes
export class ConflictError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'ConflictError';
        Object.setPrototypeOf(this, ConflictError.prototype);
    }
}

export class ValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'ValidationError';
        Object.setPrototypeOf(this, ValidationError.prototype);
    }
}

export class UnauthorizedError extends Error {
    constructor(message: string = 'Invalid credentials') {
        super(message);
        this.name = 'UnauthorizedError';
        Object.setPrototypeOf(this, UnauthorizedError.prototype);
    }
}

export class NotFoundError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'NotFoundError';
        Object.setPrototypeOf(this, NotFoundError.prototype);
    }
}

// Service Interface
export interface UserService {
    register(userData: RegisterUserDto): Promise<PublicUserDto>;
    authenticate(email: string, password: string): Promise<string>;
    getProfile(userId: string): Promise<PublicUserDto>;
    updateProfile(userId: string, data: UpdateProfileDto): Promise<PublicUserDto>;
}

@injectable()
export class UserServiceImpl implements UserService {
    constructor(
        @inject(Symbol.for('UserRepository'))
        private userRepository: UserRepository,
        @inject(Symbol.for('PasswordManagerService'))
        private passwordManagerService: PasswordManagerService
    ) {}

    /**
     * Validates email format using basic regex
     */
    private validateEmail(email: string): boolean {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    /**
     * Validates password policy:
     * - Minimum 8 characters
     * - At least one uppercase letter
     * - At least one lowercase letter
     * - At least one number
     */
    private validatePassword(password: string): boolean {
        if (password.length < 8) {
            return false;
        }
        if (!/[A-Z]/.test(password)) {
            return false;
        }
        if (!/[a-z]/.test(password)) {
            return false;
        }
        if (!/[0-9]/.test(password)) {
            return false;
        }
        return true;
    }

    /**
     * Converts User entity to PublicUserDto, excluding password
     */
    private toPublicUser(user: User): PublicUserDto {
        return {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
        };
    }

    /**
     * Registers a new user
     * @param userData - User registration data
     * @returns Public user data without password
     * @throws ValidationError if validation fails
     * @throws ConflictError if email already exists
     */
    async register(userData: RegisterUserDto): Promise<PublicUserDto> {
        // Validate required fields
        if (!userData.email || userData.email.trim().length === 0) {
            throw new ValidationError('Email is required');
        }
        if (!userData.password || userData.password.trim().length === 0) {
            throw new ValidationError('Password is required');
        }
        if (!userData.firstName || userData.firstName.trim().length === 0) {
            throw new ValidationError('First name is required');
        }
        if (!userData.lastName || userData.lastName.trim().length === 0) {
            throw new ValidationError('Last name is required');
        }

        // Validate email format
        if (!this.validateEmail(userData.email)) {
            throw new ValidationError('Invalid email format');
        }

        // Validate password policy
        if (!this.validatePassword(userData.password)) {
            throw new ValidationError(
                'Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number'
            );
        }

        // Check email uniqueness
        const existingUser = await this.userRepository.findByEmail(
            userData.email.trim().toLowerCase()
        );
        if (existingUser) {
            throw new ConflictError(
                `User with email ${userData.email} already exists`
            );
        }

        // Hash password
        const hashedPassword = await this.passwordManagerService.toHash(
            userData.password
        );

        // Create user
        const createUserDto: CreateUserDto = {
            email: userData.email.trim().toLowerCase(),
            password: hashedPassword,
            firstName: userData.firstName.trim(),
            lastName: userData.lastName.trim(),
        };

        const user = await this.userRepository.create(createUserDto);

        // Return public user data
        return this.toPublicUser(user);
    }

    /**
     * Authenticates a user and returns JWT token
     * @param email - User email
     * @param password - User password
     * @returns JWT token string
     * @throws ValidationError if email or password is missing
     * @throws UnauthorizedError if credentials are invalid
     */
    async authenticate(email: string, password: string): Promise<string> {
        // Validate inputs
        if (!email || email.trim().length === 0) {
            throw new ValidationError('Email is required');
        }
        if (!password || password.trim().length === 0) {
            throw new ValidationError('Password is required');
        }

        // Find user by email
        const user = await this.userRepository.findByEmail(
            email.trim().toLowerCase()
        );

        // Always perform password comparison to prevent timing attacks
        // If user not found, use a dummy hash comparison
        let isValid = false;
        if (user) {
            isValid = await this.passwordManagerService.compare(
                user.password,
                password
            );
        } else {
            // Perform dummy comparison to prevent timing attacks
            // Format: 64 hex chars (32 bytes salt) : 128 hex chars (64 bytes hash)
            const dummySalt = '0'.repeat(64);
            const dummyHash = '0'.repeat(128);
            const dummyPasswordHash = `${dummySalt}:${dummyHash}`;
            await this.passwordManagerService.compare(
                dummyPasswordHash,
                password
            );
        }

        if (!user || !isValid) {
            throw new UnauthorizedError('Invalid credentials');
        }

        // Generate JWT token
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            throw new Error('JWT_SECRET environment variable is not set');
        }

        const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '24h';

        const payload = {
            userId: user.id,
            email: user.email,
        };

        const token = jwt.sign(payload, jwtSecret, {
            expiresIn: jwtExpiresIn,
        } as jwt.SignOptions);

        return token;
    }

    /**
     * Gets user profile by ID
     * @param userId - User UUID
     * @returns Public user data without password
     * @throws ValidationError if userId is missing
     * @throws NotFoundError if user is not found
     */
    async getProfile(userId: string): Promise<PublicUserDto> {
        // Validate userId
        if (!userId || userId.trim().length === 0) {
            throw new ValidationError('User ID is required');
        }

        // Find user
        const user = await this.userRepository.findById(userId.trim());

        if (!user) {
            throw new NotFoundError(`User with id ${userId} not found`);
        }

        // Return public user data
        return this.toPublicUser(user);
    }

    /**
     * Updates user profile
     * @param userId - User UUID
     * @param data - Update data (firstName and/or lastName)
     * @returns Public user data without password
     * @throws ValidationError if userId is missing or data is invalid
     * @throws NotFoundError if user is not found
     */
    async updateProfile(
        userId: string,
        data: UpdateProfileDto
    ): Promise<PublicUserDto> {
        // Validate userId
        if (!userId || userId.trim().length === 0) {
            throw new ValidationError('User ID is required');
        }

        // Validate at least one field is provided
        if (
            (!data.firstName || data.firstName.trim().length === 0) &&
            (!data.lastName || data.lastName.trim().length === 0)
        ) {
            throw new ValidationError(
                'At least one field (firstName or lastName) must be provided'
            );
        }

        // Check if user exists
        const existingUser = await this.userRepository.findById(userId.trim());
        if (!existingUser) {
            throw new NotFoundError(`User with id ${userId} not found`);
        }

        // Prepare update data (only firstName and lastName allowed)
        const updateData: UpdateUserDto = {};

        if (data.firstName && data.firstName.trim().length > 0) {
            updateData.firstName = data.firstName.trim();
        }

        if (data.lastName && data.lastName.trim().length > 0) {
            updateData.lastName = data.lastName.trim();
        }

        // Update user
        const user = await this.userRepository.update(userId.trim(), updateData);

        // Return public user data
        return this.toPublicUser(user);
    }
}
