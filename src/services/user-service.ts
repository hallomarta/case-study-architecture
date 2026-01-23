import { inject, injectable } from 'inversify';
import jwt from 'jsonwebtoken';
import type { User } from '../entities/user';
import {
    EmailAlreadyExistsError,
    InvalidCredentialsError,
    InvalidRefreshTokenError,
    UserNotFoundError,
} from '../lib/errors';
import { TYPES } from '../lib/types';
import type { RefreshTokenRepository } from '../repositories/refresh-token-repository';
import type { UserRepository } from '../repositories/user-repository';
import type {
    LoginUserDto,
    RegisterUserDto,
    UpdateProfileDto,
} from '../schemas/user.schema';
import type { PasswordManagerService } from './password-manager-service';

// Re-export errors for backward compatibility
export {
    EmailAlreadyExistsError,
    InvalidCredentialsError,
    InvalidRefreshTokenError,
    UserNotFoundError,
};

export interface AuthResponse {
    user: Omit<User, 'password'>;
    accessToken: string;
    refreshToken: string;
}

export interface UserService {
    register(userData: RegisterUserDto): Promise<Omit<User, 'password'>>;
    authenticate(credentials: LoginUserDto): Promise<AuthResponse>;
    refreshTokens(refreshToken: string): Promise<AuthResponse>;
    logout(refreshToken: string): Promise<void>;
    logoutAll(userId: string): Promise<void>;
    getProfile(userId: string): Promise<Omit<User, 'password'>>;
    updateProfile(
        userId: string,
        data: UpdateProfileDto
    ): Promise<Omit<User, 'password'>>;
}

@injectable()
export class UserServiceImpl implements UserService {
    private readonly jwtSecret: string;
    private readonly jwtExpiresIn: number;
    private readonly refreshExpiresIn: number;

    constructor(
        @inject(TYPES.UserRepository)
        private userRepository: UserRepository,
        @inject(TYPES.PasswordManagerService)
        private passwordManager: PasswordManagerService,
        @inject(TYPES.RefreshTokenRepository)
        private refreshTokenRepository: RefreshTokenRepository
    ) {
        this.jwtSecret = process.env.JWT_SECRET || 'default-secret-change-me';
        this.jwtExpiresIn = parseInt(process.env.JWT_EXPIRES_IN || '3600', 10);
        // Default refresh token expiry: 7 days in seconds
        this.refreshExpiresIn = parseInt(
            process.env.JWT_REFRESH_EXPIRES_IN || '604800',
            10
        );
    }

    async register(userData: RegisterUserDto): Promise<Omit<User, 'password'>> {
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

        // Generate tokens
        const { accessToken, refreshToken } = await this.generateTokens(user);

        // Return user without password and tokens
        const { password: _, ...userWithoutPassword } = user;
        return { user: userWithoutPassword, accessToken, refreshToken };
    }

    async refreshTokens(refreshToken: string): Promise<AuthResponse> {
        // Find the refresh token
        const storedToken =
            await this.refreshTokenRepository.findByToken(refreshToken);
        if (!storedToken) {
            throw new InvalidRefreshTokenError();
        }

        // Revoke the old token (single-use)
        await this.refreshTokenRepository.revokeByToken(refreshToken);

        // Find the user
        const user = await this.userRepository.findById(storedToken.userId);
        if (!user) {
            throw new UserNotFoundError();
        }

        // Generate new tokens
        const tokens = await this.generateTokens(user);

        // Return user without password and new tokens
        const { password: _, ...userWithoutPassword } = user;
        return { user: userWithoutPassword, ...tokens };
    }

    async logout(refreshToken: string): Promise<void> {
        await this.refreshTokenRepository.revokeByToken(refreshToken);
    }

    async logoutAll(userId: string): Promise<void> {
        await this.refreshTokenRepository.revokeAllForUser(userId);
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

    private async generateTokens(
        user: User
    ): Promise<{ accessToken: string; refreshToken: string }> {
        // Generate access token (JWT)
        const accessToken = jwt.sign(
            { userId: user.id, email: user.email },
            this.jwtSecret,
            { expiresIn: this.jwtExpiresIn }
        );

        // Generate refresh token and store in database
        const expiresAt = new Date(Date.now() + this.refreshExpiresIn * 1000);
        const { token: refreshToken } =
            await this.refreshTokenRepository.create(user.id, expiresAt);

        return { accessToken, refreshToken };
    }
}
