import { injectable, inject } from 'inversify';
import jwt from 'jsonwebtoken';
import { TYPES } from '../lib/types';
import type { UserRepository } from '../repositories/user-repository';
import type { PasswordManagerService } from './password-manager-service';
import type {
    RegisterUserDto,
    LoginUserDto,
    UpdateProfileDto,
} from '../schemas/user.schema';
import type { User } from '../entities/user';

export interface AuthResponse {
    user: Omit<User, 'password'>;
    token: string;
}

export interface UserService {
    register(userData: RegisterUserDto): Promise<Omit<User, 'password'>>;
    authenticate(credentials: LoginUserDto): Promise<AuthResponse>;
    getProfile(userId: string): Promise<Omit<User, 'password'>>;
    updateProfile(
        userId: string,
        data: UpdateProfileDto
    ): Promise<Omit<User, 'password'>>;
}

export class EmailAlreadyExistsError extends Error {
    constructor() {
        super('Email already exists');
        this.name = 'EmailAlreadyExistsError';
    }
}

export class InvalidCredentialsError extends Error {
    constructor() {
        super('Invalid email or password');
        this.name = 'InvalidCredentialsError';
    }
}

export class UserNotFoundError extends Error {
    constructor() {
        super('User not found');
        this.name = 'UserNotFoundError';
    }
}

@injectable()
export class UserServiceImpl implements UserService {
    constructor(
        @inject(TYPES.UserRepository)
        private userRepository: UserRepository,
        @inject(TYPES.PasswordManagerService)
        private passwordManager: PasswordManagerService
    ) {}

    async register(
        userData: RegisterUserDto
    ): Promise<Omit<User, 'password'>> {
        // Check if email already exists
        const existingUser = await this.userRepository.findByEmail(
            userData.email
        );
        if (existingUser) {
            throw new EmailAlreadyExistsError();
        }

        // Hash the password
        const hashedPassword = await this.passwordManager.toHash(
            userData.password
        );

        // Create the user
        const user = await this.userRepository.create({
            ...userData,
            password: hashedPassword,
        });

        // Return user without password
        const { password: _, ...userWithoutPassword } = user;
        return userWithoutPassword;
    }

    async authenticate(credentials: LoginUserDto): Promise<AuthResponse> {
        // Find user by email
        const user = await this.userRepository.findByEmail(credentials.email);
        if (!user) {
            throw new InvalidCredentialsError();
        }

        // Verify password
        const isPasswordValid = await this.passwordManager.compare(
            user.password,
            credentials.password
        );
        if (!isPasswordValid) {
            throw new InvalidCredentialsError();
        }

        // Generate JWT token
        const jwtSecret = process.env.JWT_SECRET || 'default-secret-change-me';

        // Parse JWT_EXPIRES_IN - if it's a number string, use as seconds, otherwise default to 24 hours
        const expiresInEnv = process.env.JWT_EXPIRES_IN;
        const expiresInSeconds = expiresInEnv
            ? parseInt(expiresInEnv, 10) || 86400 // 24 hours in seconds as fallback
            : 86400;

        const token = jwt.sign(
            { userId: user.id, email: user.email },
            jwtSecret,
            { expiresIn: expiresInSeconds }
        );

        // Return user without password and token
        const { password: _, ...userWithoutPassword } = user;
        return { user: userWithoutPassword, token };
    }

    async getProfile(userId: string): Promise<Omit<User, 'password'>> {
        const user = await this.userRepository.findById(userId);
        if (!user) {
            throw new UserNotFoundError();
        }

        const { password: _, ...userWithoutPassword } = user;
        return userWithoutPassword;
    }

    async updateProfile(
        userId: string,
        data: UpdateProfileDto
    ): Promise<Omit<User, 'password'>> {
        const user = await this.userRepository.update(userId, data);
        if (!user) {
            throw new UserNotFoundError();
        }

        const { password: _, ...userWithoutPassword } = user;
        return userWithoutPassword;
    }
}
