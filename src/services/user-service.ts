import { inject, injectable } from 'inversify';
import jwt from 'jsonwebtoken';
import type { User } from '../entities/user';
import {
    EmailAlreadyExistsError,
    InvalidCredentialsError,
    InvalidRefreshTokenError,
    InvalidResetTokenError,
    UserNotFoundError,
} from '../lib/errors';
import { logger } from '../lib/logger';
import { TYPES } from '../lib/types';
import type { PasswordResetTokenRepository } from '../repositories/password-reset-token-repository';
import type { RefreshTokenRepository } from '../repositories/refresh-token-repository';
import type { UserRepository } from '../repositories/user-repository';
import type {
    ChangePasswordDto,
    LoginUserDto,
    RegisterUserDto,
    ResetPasswordDto,
    UpdateProfileDto,
} from '../schemas/user.schema';
import type { EmailService } from './email-service';
import type { PasswordManagerService } from './password-manager-service';

// Re-export errors for backward compatibility
export {
    EmailAlreadyExistsError,
    InvalidCredentialsError,
    InvalidRefreshTokenError,
    InvalidResetTokenError,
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
    requestPasswordReset(email: string): Promise<void>;
    resetPassword(data: ResetPasswordDto): Promise<void>;
    changePassword(userId: string, data: ChangePasswordDto): Promise<void>;
}

@injectable()
export class UserServiceImpl implements UserService {
    private readonly jwtSecret: string;
    private readonly jwtExpiresIn: number;
    private readonly refreshExpiresIn: number;
    private readonly resetTokenExpiresIn: number; // 1 hour in milliseconds

    constructor(
        @inject(TYPES.UserRepository)
        private userRepository: UserRepository,
        @inject(TYPES.PasswordManagerService)
        private passwordManager: PasswordManagerService,
        @inject(TYPES.RefreshTokenRepository)
        private refreshTokenRepository: RefreshTokenRepository,
        @inject(TYPES.PasswordResetTokenRepository)
        private passwordResetTokenRepository: PasswordResetTokenRepository,
        @inject(TYPES.EmailService)
        private emailService: EmailService
    ) {
        this.jwtSecret = process.env.JWT_SECRET || 'default-secret-change-me';
        this.jwtExpiresIn = parseInt(process.env.JWT_EXPIRES_IN || '3600', 10);
        // Default refresh token expiry: 7 days in seconds
        this.refreshExpiresIn = parseInt(
            process.env.JWT_REFRESH_EXPIRES_IN || '604800',
            10
        );
        // Password reset token expiry: 1 hour
        this.resetTokenExpiresIn = 60 * 60 * 1000;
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

        // Update last login timestamp
        await this.userRepository.update(user.id, { lastLoginAt: new Date() });

        // Generate tokens
        const { accessToken, refreshToken } = await this.generateTokens(user);

        // Return user without password and tokens
        const { password: _, ...userWithoutPassword } = user;
        return { user: { ...userWithoutPassword, lastLoginAt: new Date() }, accessToken, refreshToken };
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

    /**
     * Request a password reset for the given email.
     * Always returns success to prevent email enumeration attacks.
     * Sends an email with a reset link if the user exists.
     */
    async requestPasswordReset(email: string): Promise<void> {
        const user = await this.userRepository.findByEmail(email);

        if (user) {
            // Generate reset token
            const expiresAt = new Date(Date.now() + this.resetTokenExpiresIn);
            const { token } = await this.passwordResetTokenRepository.create(
                user.id,
                expiresAt
            );

            // Send password reset email
            try {
                await this.emailService.sendPasswordResetEmail(user.email, token);
                logger.info(
                    { userId: user.id, email: user.email },
                    'Password reset email sent'
                );
            } catch (error) {
                logger.error(
                    { error, userId: user.id, email: user.email },
                    'Failed to send password reset email'
                );
                // Don't throw - we don't want to reveal if email sending failed
            }
        } else {
            // Log but don't reveal that user doesn't exist
            logger.info(
                { email },
                'Password reset requested for non-existent email'
            );
        }

        // Always succeed to prevent email enumeration
    }

    /**
     * Reset password using a reset token.
     * Validates the token from the database and updates the password.
     */
    async resetPassword(data: ResetPasswordDto): Promise<void> {
        // Find the reset token
        const resetToken = await this.passwordResetTokenRepository.findByToken(
            data.token
        );

        if (!resetToken) {
            throw new InvalidResetTokenError();
        }

        // Find the user
        const user = await this.userRepository.findById(resetToken.userId);
        if (!user) {
            throw new InvalidResetTokenError();
        }

        // Hash the new password
        const hashedPassword = await this.passwordManager.toHash(
            data.password
        );

        // Update the user's password
        await this.userRepository.update(user.id, { password: hashedPassword });

        // Mark the token as used
        await this.passwordResetTokenRepository.markAsUsed(data.token);

        // Revoke all refresh tokens for security
        await this.refreshTokenRepository.revokeAllForUser(user.id);

        logger.info({ userId: user.id }, 'Password reset successfully');
    }

    /**
     * Change password for an authenticated user.
     * Requires verification of current password.
     */
    async changePassword(
        userId: string,
        data: ChangePasswordDto
    ): Promise<void> {
        const user = await this.userRepository.findById(userId);
        if (!user) {
            throw new UserNotFoundError();
        }

        // Verify current password
        const isPasswordValid = await this.passwordManager.compare(
            user.password,
            data.currentPassword
        );
        if (!isPasswordValid) {
            throw new InvalidCredentialsError();
        }

        // Hash new password and update
        const hashedPassword = await this.passwordManager.toHash(
            data.newPassword
        );
        await this.userRepository.update(userId, { password: hashedPassword });

        // Invalidate all refresh tokens for security
        await this.refreshTokenRepository.revokeAllForUser(userId);

        logger.info({ userId }, 'Password changed successfully');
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
