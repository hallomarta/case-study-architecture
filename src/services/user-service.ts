import 'reflect-metadata';
import { injectable, inject } from 'inversify';
import jwt from 'jsonwebtoken';

import { TYPES } from '../lib/types';
import { BadRequestError, ConflictError, UnauthorizedError, NotFoundError } from '../lib/errors';
import {
    validateEmail,
    validatePassword,
    normalizeEmail,
    normalizeName,
    isValidName,
} from '../lib/validation';
import { UserRepository } from '../repositories/user-repository';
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

// ─── Interface ───────────────────────────────────────────────────────────────

export interface UserService {
    register(data: RegisterUserDto): Promise<UserProfileDto>;
    authenticate(email: string, password: string): Promise<{ token: string }>;
    getProfile(userId: string): Promise<UserProfileDto>;
    updateProfile(userId: string, data: UpdateProfileDto): Promise<UserProfileDto>;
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
        @inject(TYPES.UserRepository) private readonly userRepository: UserRepository,
        @inject(TYPES.PasswordManagerService)
        private readonly passwordManager: PasswordManagerService,
    ) {}

    async register(data: RegisterUserDto): Promise<UserProfileDto> {
        const { email: rawEmail, password, firstName: rawFirstName, lastName: rawLastName } = data;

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
            const dbError = error as { code?: string; errno?: number; message?: string; detail?: string; constraint?: string };
            // Postgres unique constraint violation: 23505
            // SQLite unique constraint violation: SQLITE_CONSTRAINT (errno 19)
            const isUniqueViolation =
                dbError.code === '23505' || dbError.code === 'SQLITE_CONSTRAINT' || dbError.errno === 19;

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

    async authenticate(email: string, password: string): Promise<{ token: string }> {
        if (!email || !password) {
            throw new BadRequestError('Email and password are required');
        }

        const normalizedEmail = normalizeEmail(email);
        const user = await this.userRepository.findByEmail(normalizedEmail);
        if (!user) {
            throw new UnauthorizedError('Invalid credentials');
        }

        const passwordMatch = await this.passwordManager.compare(user.password, password);
        if (!passwordMatch) {
            throw new UnauthorizedError('Invalid credentials');
        }

        const secret = process.env.JWT_SECRET;
        if (!secret) {
            throw new Error('JWT_SECRET environment variable is not set');
        }

        // Use JWT_EXPIRES_IN from env, falling back to '1h' if not provided
        const expiresIn = (process.env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn']) ?? '1h';

        const token = jwt.sign({ userId: user.id, email: user.email }, secret, {
            expiresIn,
        });
        return { token };
    }

    async getProfile(userId: string): Promise<UserProfileDto> {
        const user = await this.userRepository.findById(userId);
        if (!user) {
            throw new NotFoundError('User not found');
        }
        return toProfileDto(user);
    }

    async updateProfile(userId: string, data: UpdateProfileDto): Promise<UserProfileDto> {
        const updateData: UpdateProfileDto = {};

        if (data.firstName !== undefined) {
            if (!isValidName(data.firstName)) {
                throw new BadRequestError('firstName must be a non-empty string');
            }
            updateData.firstName = normalizeName(data.firstName);
        }

        if (data.lastName !== undefined) {
            if (!isValidName(data.lastName)) {
                throw new BadRequestError('lastName must be a non-empty string');
            }
            updateData.lastName = normalizeName(data.lastName);
        }

        // Validate that at least one field is provided
        if (updateData.firstName === undefined && updateData.lastName === undefined) {
            throw new BadRequestError('At least one of firstName or lastName must be provided');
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
}
