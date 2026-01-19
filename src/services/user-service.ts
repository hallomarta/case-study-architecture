import { injectable, inject } from 'inversify';
import { UserRepository } from '../repositories/user-repository';
import { TokenRepository } from '../repositories/token-repository';
import { PasswordManagerService } from './password-manager-service';
import { JwtService } from './jwt-service';
import { User } from '../entities/user';
import { TYPES, ValidationError, ConflictError, AuthenticationError, NotFoundError } from '../lib';

export interface UserService {
    register(data: {
        email: string;
        password: string;
        firstName: string;
        lastName: string;
    }): Promise<User>;
    
    authenticate(email: string, password: string): Promise<{
        user: User;
        accessToken: string;
        refreshToken: string;
        expiresAt: number;
    }>;
    
    refreshAccessToken(refreshToken: string): Promise<{
        accessToken: string;
        expiresAt: number;
    }>;
    
    logout(refreshToken: string): Promise<void>;
    
    logoutAllDevices(userId: string): Promise<void>;
    
    getProfile(userId: string): Promise<User>;
    
    updateProfile(userId: string, data: {
        firstName?: string;
        lastName?: string;
    }): Promise<User>;
}

@injectable()
export class UserServiceImpl implements UserService {
    constructor(
        @inject(TYPES.UserRepository) private userRepository: UserRepository,
        @inject(TYPES.PasswordManagerService) private passwordManager: PasswordManagerService,
        @inject(TYPES.JwtService) private jwtService: JwtService,
        @inject(TYPES.TokenRepository) private tokenRepository: TokenRepository
    ) {}

    async register(data: {
        email: string;
        password: string;
        firstName: string;
        lastName: string;
    }): Promise<User> {
        this.validateRegistrationData(data);
        const existingUser = await this.userRepository.findByEmail(data.email);
        if (existingUser) {
            throw new ConflictError('User with this email already exists');
        }
        const hashedPassword = await this.passwordManager.toHash(data.password);
        const user = await this.userRepository.create({
            email: data.email,
            password: hashedPassword,
            firstName: data.firstName,
            lastName: data.lastName,
        });

        return user;
    }

    async authenticate(email: string, password: string): Promise<{
        user: User;
        accessToken: string;
        refreshToken: string;
        expiresAt: number;
    }> {
        if (!email || !password) {
            throw new ValidationError(['Email and password are required']);
        }

        const user = await this.userRepository.findByEmail(email);
        if (!user) {
            throw new AuthenticationError('Invalid email or password');
        }

        const isPasswordValid = await this.passwordManager.compare(
            user.password,
            password
        );

        if (!isPasswordValid) {
            throw new AuthenticationError('Invalid email or password');
        }

        const accessToken = this.jwtService.generateAccessToken(user.id);
        const refreshToken = this.jwtService.generateRefreshToken(user.id);
        const hashedToken = this.jwtService.hashToken(refreshToken);
        const refreshTokenExpiresAt = new Date();
        refreshTokenExpiresAt.setDate(refreshTokenExpiresAt.getDate() + 7); // 7 days

        await this.tokenRepository.create(user.id, hashedToken, refreshTokenExpiresAt);
        const now = Math.floor(Date.now() / 1000);
        const expiresAt = now + 900;

        return {
            user,
            accessToken,
            refreshToken,
            expiresAt, // 15 minutes in seconds
        };
    }

    async refreshAccessToken(refreshToken: string): Promise<{
        accessToken: string;
        expiresAt: number;
    }> {
        let userId: string;
        try {
            const payload = this.jwtService.verifyRefreshToken(refreshToken);
            userId = payload.userId;
        } catch (error) {
            throw new AuthenticationError('Invalid or expired refresh token');
        }

        const hashedToken = this.jwtService.hashToken(refreshToken);
        const storedToken = await this.tokenRepository.findByToken(hashedToken);

        if (!storedToken) {
            throw new AuthenticationError('Refresh token not found or revoked');
        }

        if (storedToken.expiresAt < new Date()) {
            throw new AuthenticationError('Refresh token expired');
        }
        const accessToken = this.jwtService.generateAccessToken(userId);
        const now = Math.floor(Date.now() / 1000);
        const expiresAt = now + 900;

        return {
            accessToken,
            expiresAt,
        };
    }

    async logout(refreshToken: string): Promise<void> {
        const hashedToken = this.jwtService.hashToken(refreshToken);
        await this.tokenRepository.revokeToken(hashedToken);
    }

    async logoutAllDevices(userId: string): Promise<void> {
        await this.tokenRepository.revokeAllUserTokens(userId);
    }

    async getProfile(userId: string): Promise<User> {
        const user = await this.userRepository.findById(userId);

        if (!user) {
            throw new NotFoundError('User not found');
        }

        return user;
    }

    async updateProfile(userId: string, data: {
        firstName?: string;
        lastName?: string;
    }): Promise<User> {
        const existingUser = await this.userRepository.findById(userId);
        if (!existingUser) {
            throw new NotFoundError('User not found');
        }
        this.validateUpdateData(data);
        const updatedUser = await this.userRepository.update(userId, data);

        if (!updatedUser) {
            throw new NotFoundError('User not found after update');
        }

        return updatedUser;
    }

    private validateRegistrationData(data: {
        email: string;
        password: string;
        firstName: string;
        lastName: string;
    }): void {
        const errors: string[] = [];

        if (!data.email) {
            errors.push('Email is required');
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
            errors.push('Invalid email format');
        }

        if (!data.password) {
            errors.push('Password is required');
        } else {
            if (data.password.length < 8) {
                errors.push('Password must be at least 8 characters long');
            }
            if (!/[A-Z]/.test(data.password) || !/[a-z]/.test(data.password) || !/\d/.test(data.password)) {
                errors.push('Password must contain uppercase, lowercase, and number');
            }
        }

        if (!data.firstName || data.firstName.trim().length < 2) {
            errors.push('First name must be at least 2 characters long');
        }
        if (!data.lastName || data.lastName.trim().length < 2) {
            errors.push('Last name must be at least 2 characters long');
        }

        if (errors.length > 0) {
            throw new ValidationError(errors);
        }
    }

    private validateUpdateData(data: {
        firstName?: string;
        lastName?: string;
    }): void {
        const errors: string[] = [];

        if (data.firstName !== undefined && data.firstName.trim().length < 2) {
            errors.push('First name must be at least 2 characters long');
        }

        if (data.lastName !== undefined && data.lastName.trim().length < 2) {
            errors.push('Last name must be at least 2 characters long');
        }

        if (errors.length > 0) {
            throw new ValidationError(errors);
        }
    }
}
