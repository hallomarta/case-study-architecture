import 'reflect-metadata';
import crypto from 'crypto';
import { injectable, inject } from 'inversify';
import jwt from 'jsonwebtoken';

import { TYPES } from '../lib/types';
import {
    BadRequestError,
    ConflictError,
    UnauthorizedError,
    NotFoundError,
} from '../lib/errors';
import {
    validateEmail,
    validatePassword,
    normalizeEmail,
    normalizeName,
    isValidName,
} from '../lib/validation';
import { UserRepository } from '../repositories/user-repository';
import { RefreshTokenRepository } from '../repositories/refresh-token-repository';
import { PasswordResetTokenRepository } from '../repositories/password-reset-token-repository';
import { PasswordResetTokenDelivery } from './password-reset-token-delivery';
import { PasswordManagerService } from './password-manager-service';
import { User } from '../entities/user';

// ─── DTOs ────────────────────────────────────────────────────────────────────

export interface RegisterUserDto {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
}

export interface UpdateProfileDto {
    firstName?: string;
    lastName?: string;
}

export interface UserProfileDto {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface AuthResponseDto {
    accessToken: string;
    refreshToken: string;
}

export interface RefreshTokenPayload {
    userId: string;
    jti: string;
}

function isRefreshTokenPayload(
    payload: unknown
): payload is RefreshTokenPayload {
    const p = payload as Record<string, unknown>;
    return (
        payload !== null &&
        typeof payload === 'object' &&
        typeof p.userId === 'string' &&
        p.userId.trim().length > 0 &&
        typeof p.jti === 'string' &&
        p.jti.trim().length > 0
    );
}

// ─── Interface ───────────────────────────────────────────────────────────────

export interface UserService {
    register(data: RegisterUserDto): Promise<UserProfileDto>;
    authenticate(email: string, password: string): Promise<AuthResponseDto>;
    refresh(refreshToken: string): Promise<AuthResponseDto>;
    logout(refreshToken: string): Promise<void>;
    getProfile(userId: string): Promise<UserProfileDto>;
    updateProfile(
        userId: string,
        data: UpdateProfileDto
    ): Promise<UserProfileDto>;
    requestPasswordReset(email: string): Promise<void>;
    confirmPasswordReset(token: string, newPassword: string): Promise<void>;
}

// ─── Mapper ───────────────────────────────────────────────────────────────────

function toProfileDto(user: User): UserProfileDto {
    return {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
    };
}

// ─── Implementation ───────────────────────────────────────────────────────────

@injectable()
export class UserServiceImpl implements UserService {
    constructor(
        @inject(TYPES.UserRepository)
        private readonly userRepository: UserRepository,
        @inject(TYPES.RefreshTokenRepository)
        private readonly refreshTokenRepository: RefreshTokenRepository,
        @inject(TYPES.PasswordResetTokenRepository)
        private readonly passwordResetTokenRepository: PasswordResetTokenRepository,
        @inject(TYPES.PasswordResetTokenDelivery)
        private readonly passwordResetTokenDelivery: PasswordResetTokenDelivery,
        @inject(TYPES.PasswordManagerService)
        private readonly passwordManager: PasswordManagerService
    ) {}

    async register(data: RegisterUserDto): Promise<UserProfileDto> {
        const {
            email: rawEmail,
            password,
            firstName: rawFirstName,
            lastName: rawLastName,
        } = data;

        // Validate required fields
        if (!isValidName(rawFirstName)) {
            throw new BadRequestError('firstName is required');
        }
        if (!isValidName(rawLastName)) {
            throw new BadRequestError('lastName is required');
        }

        const email = normalizeEmail(rawEmail || '');
        const firstName = normalizeName(rawFirstName);
        const lastName = normalizeName(rawLastName);

        const emailError = validateEmail(email);
        if (emailError) {
            throw new BadRequestError(emailError);
        }

        const passwordError = validatePassword(password);
        if (passwordError) {
            throw new BadRequestError(passwordError);
        }

        // Check for duplicate email
        const existing = await this.userRepository.findByEmail(email);
        if (existing) {
            throw new ConflictError('Email already in use');
        }

        const hashedPassword = await this.passwordManager.toHash(password);

        try {
            const user = await this.userRepository.create({
                email,
                password: hashedPassword,
                firstName,
                lastName,
            });

            return toProfileDto(user);
        } catch (error: unknown) {
            const dbError = error as {
                code?: string;
                errno?: number;
                message?: string;
                detail?: string;
                constraint?: string;
            };
            // Postgres unique constraint violation: 23505
            // SQLite unique constraint violation: SQLITE_CONSTRAINT (errno 19)
            const isUniqueViolation =
                dbError.code === '23505' ||
                dbError.code === 'SQLITE_CONSTRAINT' ||
                dbError.errno === 19;

            if (isUniqueViolation) {
                // Confirm it's the email constraint if metadata is available
                const message = (dbError.message || '').toLowerCase();
                const detail = (dbError.detail || '').toLowerCase();
                const constraint = (dbError.constraint || '').toLowerCase();

                if (
                    message.includes('email') ||
                    detail.includes('email') ||
                    constraint.includes('email')
                ) {
                    throw new ConflictError('Email already in use');
                }
            }
            throw error;
        }
    }

    async authenticate(
        email: string,
        password: string
    ): Promise<AuthResponseDto> {
        if (!email || !password) {
            throw new BadRequestError('Email and password are required');
        }

        const normalizedEmail = normalizeEmail(email);
        const user = await this.userRepository.findByEmail(normalizedEmail);
        if (!user) {
            throw new UnauthorizedError('Invalid credentials');
        }

        const passwordMatch = await this.passwordManager.compare(
            user.password,
            password
        );
        if (!passwordMatch) {
            throw new UnauthorizedError('Invalid credentials');
        }

        return this.generateTokens(user);
    }

    private async generateTokens(
        user: User,
        replacedByTokenId?: string
    ): Promise<AuthResponseDto> {
        const accessTokenSecret = process.env.JWT_SECRET;
        const refreshTokenSecret = process.env.JWT_REFRESH_SECRET;
        if (!accessTokenSecret || !refreshTokenSecret) {
            throw new Error('JWT secrets are not set in environment variables');
        }

        const accessTokenExpiresIn =
            (process.env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn']) ??
            '1h';
        const refreshTokenExpiresIn =
            (process.env
                .JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn']) ??
            '7d';

        const accessToken = jwt.sign(
            { userId: user.id, email: user.email },
            accessTokenSecret,
            {
                expiresIn: accessTokenExpiresIn,
                algorithm: 'HS256',
                issuer: process.env.JWT_ISSUER || 'case-study-api',
                audience: process.env.JWT_AUDIENCE || 'case-study-users',
            }
        );

        const maxRetries = 2;
        for (let i = 0; i < maxRetries; i++) {
            const jti = crypto.randomUUID();
            const refreshToken = jwt.sign(
                { userId: user.id, jti },
                refreshTokenSecret,
                {
                    expiresIn: refreshTokenExpiresIn,
                    algorithm: 'HS256',
                    issuer: process.env.JWT_ISSUER || 'case-study-api',
                    audience:
                        process.env.JWT_REFRESH_AUDIENCE ||
                        'case-study-refresh-tokens',
                }
            );

            const decoded = jwt.decode(refreshToken) as { exp: number };
            const expiresAt = new Date(decoded.exp * 1000);

            try {
                await this.refreshTokenRepository.create({
                    userId: user.id,
                    tokenHash: this.hashToken(refreshToken),
                    expiresAt,
                    replacedByTokenId,
                });

                return { accessToken, refreshToken };
            } catch (error: unknown) {
                const dbError = error as { code?: string; errno?: number };
                const isUniqueViolation =
                    dbError.code === '23505' ||
                    dbError.code === 'SQLITE_CONSTRAINT' ||
                    dbError.errno === 19;

                if (isUniqueViolation && i < maxRetries - 1) {
                    continue;
                }
                throw error;
            }
        }

        // Fallback (though loop should return or throw)
        throw new Error('Failed to generate unique refresh token');
    }

    private hashToken(token: string): string {
        return crypto.createHash('sha256').update(token).digest('hex');
    }

    async refresh(refreshToken: string): Promise<AuthResponseDto> {
        if (!refreshToken) {
            throw new BadRequestError('Refresh token is required');
        }

        if (refreshToken.length > 1024) {
            throw new UnauthorizedError('Invalid refresh token');
        }

        const secret = process.env.JWT_REFRESH_SECRET;
        if (!secret) {
            throw new Error(
                'JWT_REFRESH_SECRET environment variable is not set'
            );
        }

        let decoded: unknown;
        try {
            decoded = jwt.verify(refreshToken, secret, {
                algorithms: ['HS256'],
                issuer: process.env.JWT_ISSUER || 'case-study-api',
                audience:
                    process.env.JWT_REFRESH_AUDIENCE ||
                    'case-study-refresh-tokens',
            });
        } catch (error) {
            throw new UnauthorizedError('Invalid refresh token');
        }

        if (!isRefreshTokenPayload(decoded)) {
            throw new UnauthorizedError('Invalid refresh token');
        }

        const tokenHash = this.hashToken(refreshToken);
        const storedToken =
            await this.refreshTokenRepository.findActiveByTokenHash(tokenHash);

        if (!storedToken || storedToken.userId !== decoded.userId) {
            throw new UnauthorizedError('Invalid refresh token');
        }

        const user = await this.userRepository.findById(decoded.userId);
        if (!user) {
            throw new UnauthorizedError('User not found');
        }

        // Revoke the old token
        await this.refreshTokenRepository.revoke(storedToken.id);

        // Generate new tokens (rotation)
        return this.generateTokens(user, storedToken.id);
    }

    async logout(refreshToken: string): Promise<void> {
        if (!refreshToken) {
            throw new BadRequestError('Refresh token is required');
        }

        if (refreshToken.length > 1024) {
            return; // Fail silently or ignore
        }

        const tokenHash = this.hashToken(refreshToken);
        await this.refreshTokenRepository.revokeByTokenHash(tokenHash);
    }

    async getProfile(userId: string): Promise<UserProfileDto> {
        const user = await this.userRepository.findById(userId);
        if (!user) {
            throw new NotFoundError('User not found');
        }
        return toProfileDto(user);
    }

    async updateProfile(
        userId: string,
        data: UpdateProfileDto
    ): Promise<UserProfileDto> {
        const updateData: UpdateProfileDto = {};

        if (data.firstName !== undefined) {
            if (!isValidName(data.firstName)) {
                throw new BadRequestError(
                    'firstName must be a non-empty string'
                );
            }
            updateData.firstName = normalizeName(data.firstName);
        }

        if (data.lastName !== undefined) {
            if (!isValidName(data.lastName)) {
                throw new BadRequestError(
                    'lastName must be a non-empty string'
                );
            }
            updateData.lastName = normalizeName(data.lastName);
        }

        // Validate that at least one field is provided
        if (
            updateData.firstName === undefined &&
            updateData.lastName === undefined
        ) {
            throw new BadRequestError(
                'At least one of firstName or lastName must be provided'
            );
        }

        // findById check — repository.update already throws NotFoundError,
        // but we verify here to surface a clear error before the DB call.
        const existing = await this.userRepository.findById(userId);
        if (!existing) {
            throw new NotFoundError('User not found');
        }

        const updated = await this.userRepository.update(userId, updateData);
        return toProfileDto(updated);
    }

    async requestPasswordReset(email: string): Promise<void> {
        if (!email) {
            throw new BadRequestError('Email is required');
        }

        const normalizedEmail = normalizeEmail(email);
        const emailError = validateEmail(normalizedEmail);
        if (emailError) {
            throw new BadRequestError(emailError);
        }

        const user = await this.userRepository.findByEmail(normalizedEmail);

        // Always return generic success, even if user doesn't exist
        if (!user) {
            return;
        }

        // Revoke or invalidate previous reset tokens when a new one is requested
        await this.passwordResetTokenRepository.revokeAllForUser(user.id);

        const token = crypto.randomBytes(32).toString('hex');
        const tokenHash = this.hashToken(token);
        const expiryMs = parseInt(
            process.env.PASSWORD_RESET_EXPIRY_MS || '3600000',
            10
        );
        const expiresAt = new Date(Date.now() + expiryMs);

        await this.passwordResetTokenRepository.create({
            userId: user.id,
            tokenHash,
            expiresAt,
        });

        await this.passwordResetTokenDelivery.sendResetToken(user.email, token);
    }

    async confirmPasswordReset(
        token: string,
        newPassword: string
    ): Promise<void> {
        if (!token) {
            throw new BadRequestError('Token is required');
        }

        if (token.length > 1024) {
            throw new BadRequestError('Invalid or expired token');
        }

        const passwordError = validatePassword(newPassword);
        if (passwordError) {
            throw new BadRequestError(passwordError);
        }

        const tokenHash = this.hashToken(token);
        const storedToken =
            await this.passwordResetTokenRepository.findByTokenHash(tokenHash);

        if (
            !storedToken ||
            storedToken.usedAt ||
            storedToken.expiresAt < new Date()
        ) {
            // Generic error to not expose token existence
            throw new BadRequestError('Invalid or expired token');
        }

        const hashedPassword = await this.passwordManager.toHash(newPassword);
        await this.userRepository.updatePassword(
            storedToken.userId,
            hashedPassword
        );

        // Revoke all existing reset tokens when one is successfully used
        await this.passwordResetTokenRepository.revokeAllForUser(
            storedToken.userId
        );

        // Revoke all refresh tokens for the user upon password reset
        await this.refreshTokenRepository.revokeAllForUser(storedToken.userId);
    }
}
