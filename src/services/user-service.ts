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
import type { EventBus } from './event-bus';
import type { PasswordManagerService } from './password-manager-service';

/**
 * Request context for audit logging (IP, user agent, etc.)
 */
export interface RequestContext {
    ipAddress?: string;
    userAgent?: string;
}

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
    register(
        userData: RegisterUserDto,
        ctx?: RequestContext
    ): Promise<Omit<User, 'password'>>;
    authenticate(
        credentials: LoginUserDto,
        ctx?: RequestContext
    ): Promise<AuthResponse>;
    refreshTokens(refreshToken: string): Promise<AuthResponse>;
    logout(refreshToken: string, ctx?: RequestContext): Promise<void>;
    logoutAll(userId: string): Promise<void>;
    getProfile(userId: string): Promise<Omit<User, 'password'>>;
    updateProfile(
        userId: string,
        data: UpdateProfileDto
    ): Promise<Omit<User, 'password'>>;
    requestPasswordReset(email: string, ctx?: RequestContext): Promise<void>;
    resetPassword(data: ResetPasswordDto, ctx?: RequestContext): Promise<void>;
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
        private emailService: EmailService,
        @inject(TYPES.EventBus)
        private eventBus: EventBus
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

    async register(
        userData: RegisterUserDto,
        ctx?: RequestContext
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

        // Emit user.registered event
        this.eventBus.emit({
            eventType: 'user.registered',
            userId: user.id,
            email: user.email,
            ipAddress: ctx?.ipAddress,
            userAgent: ctx?.userAgent,
            timestamp: new Date(),
            metadata: { firstName: user.firstName, lastName: user.lastName },
        });

        // Return user without password
        const { password: _, ...userWithoutPassword } = user;
        return userWithoutPassword;
    }

    async authenticate(
        credentials: LoginUserDto,
        ctx?: RequestContext
    ): Promise<AuthResponse> {
        // Find user by email
        const user = await this.userRepository.findByEmail(credentials.email);
        if (!user) {
            // Emit login failed event (user not found)
            this.eventBus.emit({
                eventType: 'user.login.failed',
                email: credentials.email,
                ipAddress: ctx?.ipAddress,
                userAgent: ctx?.userAgent,
                timestamp: new Date(),
                metadata: { reason: 'user_not_found' },
            });
            throw new InvalidCredentialsError();
        }

        // Verify password
        const isPasswordValid = await this.passwordManager.compare(
            user.password,
            credentials.password
        );
        if (!isPasswordValid) {
            // Emit login failed event (invalid password)
            this.eventBus.emit({
                eventType: 'user.login.failed',
                userId: user.id,
                email: credentials.email,
                ipAddress: ctx?.ipAddress,
                userAgent: ctx?.userAgent,
                timestamp: new Date(),
                metadata: { reason: 'invalid_password' },
            });
            throw new InvalidCredentialsError();
        }

        // Update last login timestamp
        await this.userRepository.update(user.id, { lastLoginAt: new Date() });

        // Generate tokens
        const { accessToken, refreshToken } = await this.generateTokens(user);

        // Emit login success event
        this.eventBus.emit({
            eventType: 'user.login.success',
            userId: user.id,
            email: user.email,
            ipAddress: ctx?.ipAddress,
            userAgent: ctx?.userAgent,
            timestamp: new Date(),
        });

        // Return user without password and tokens
        const { password: _, ...userWithoutPassword } = user;
        return {
            user: { ...userWithoutPassword, lastLoginAt: new Date() },
            accessToken,
            refreshToken,
        };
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

    async logout(refreshToken: string, ctx?: RequestContext): Promise<void> {
        // Find the token to get user info for the event
        const storedToken =
            await this.refreshTokenRepository.findByToken(refreshToken);

        await this.refreshTokenRepository.revokeByToken(refreshToken);

        // Emit logout event if token was valid
        if (storedToken) {
            const user = await this.userRepository.findById(storedToken.userId);
            this.eventBus.emit({
                eventType: 'user.logout',
                userId: storedToken.userId,
                email: user?.email ?? 'unknown',
                ipAddress: ctx?.ipAddress,
                userAgent: ctx?.userAgent,
                timestamp: new Date(),
            });
        }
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
    async requestPasswordReset(
        email: string,
        ctx?: RequestContext
    ): Promise<void> {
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
                await this.emailService.sendPasswordResetEmail(
                    user.email,
                    token
                );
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

            // Emit password reset requested event
            this.eventBus.emit({
                eventType: 'user.password.reset.requested',
                userId: user.id,
                email: user.email,
                ipAddress: ctx?.ipAddress,
                userAgent: ctx?.userAgent,
                timestamp: new Date(),
            });
        } else {
            // Log but don't reveal that user doesn't exist
            logger.info(
                { email },
                'Password reset requested for non-existent email'
            );

            // Still emit event for security monitoring (without userId)
            this.eventBus.emit({
                eventType: 'user.password.reset.requested',
                email,
                ipAddress: ctx?.ipAddress,
                userAgent: ctx?.userAgent,
                timestamp: new Date(),
                metadata: { userExists: false },
            });
        }

        // Always succeed to prevent email enumeration
    }

    /**
     * Reset password using a reset token.
     * Validates the token from the database and updates the password.
     */
    async resetPassword(
        data: ResetPasswordDto,
        ctx?: RequestContext
    ): Promise<void> {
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
        const hashedPassword = await this.passwordManager.toHash(data.password);

        // Update the user's password
        await this.userRepository.update(user.id, { password: hashedPassword });

        // Mark the token as used
        await this.passwordResetTokenRepository.markAsUsed(data.token);

        // Revoke all refresh tokens for security
        await this.refreshTokenRepository.revokeAllForUser(user.id);

        // Emit password reset completed event
        this.eventBus.emit({
            eventType: 'user.password.reset.completed',
            userId: user.id,
            email: user.email,
            ipAddress: ctx?.ipAddress,
            userAgent: ctx?.userAgent,
            timestamp: new Date(),
        });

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
