import { injectable, inject } from 'inversify';
import jwt, { SignOptions } from 'jsonwebtoken';
import { validate } from 'class-validator';
import { plainToClass } from 'class-transformer';

import { TYPES } from '../lib';
import { UserRepository } from '../repositories';
import { PasswordManagerService } from './password-manager-service';
import { RegisterUserDto, UpdateProfileDto } from '../dto';

export interface UserService {
    register(userData: RegisterUserDto): Promise<{
        id: string;
        email: string;
        firstName: string;
        lastName: string;
    }>;
    authenticate(
        email: string,
        password: string,
    ): Promise<{ token: string; expiresIn: string }>;
    getProfile(
        userId: string,
    ): Promise<{
        id: string;
        email: string;
        firstName: string;
        lastName: string;
        createdAt: Date;
        updatedAt: Date;
    }>;
    updateProfile(
        userId: string,
        data: UpdateProfileDto,
    ): Promise<{
        id: string;
        email: string;
        firstName: string;
        lastName: string;
    }>;
}

@injectable()
export class UserServiceImpl implements UserService {
    constructor(
        @inject(TYPES.UserRepository) private userRepository: UserRepository,
        @inject(TYPES.PasswordManagerService)
        private passwordManager: PasswordManagerService,
    ) {}

    async register(userData: RegisterUserDto) {
        // Validate input
        const dto = plainToClass(RegisterUserDto, userData);
        const errors = await validate(dto);
        if (errors.length > 0) {
            const messages = errors
                .map(e => Object.values(e.constraints || {}).join(', '))
                .join('; ');
            throw new Error(messages);
        }

        // Normalize email (MED-02)
        userData.email = userData.email.toLowerCase().trim();

        // Check if user already exists
        const existingUser = await this.userRepository.findByEmail(
            userData.email,
        );
        if (existingUser) {
            throw new Error('A user with this email already exists');
        }

        // Hash password
        const hashedPassword = await this.passwordManager.toHash(
            userData.password,
        );

        // Create user
        const user = await this.userRepository.create({
            ...userData,
            password: hashedPassword,
        });

        return {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
        };
    }

    async authenticate(email: string, password: string) {
        // Normalize email
        email = email.toLowerCase().trim();
        const user = await this.userRepository.findByEmail(email);
        if (!user) {
            throw new Error('Invalid credentials');
        }

        const isPasswordValid = await this.passwordManager.compare(
            user.password,
            password,
        );
        if (!isPasswordValid) {
            throw new Error('Invalid credentials');
        }

        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            throw new Error('JWT_SECRET environment variable is not set');
        }

        const allowedExpirations = ['1h', '2h', '8h', '12h', '24h'];
        const expiresIn = allowedExpirations.includes(process.env.JWT_EXPIRES_IN || '')
            ? process.env.JWT_EXPIRES_IN!
            : '24h';

        const signOptions: SignOptions = {
            expiresIn: expiresIn as any,
            algorithm: 'HS256',
            issuer: 'case-study-auth',
            audience: 'case-study-api',
        };
        const token = jwt.sign(
            { userId: user.id, email: user.email },
            jwtSecret,
            signOptions,
        );

        return { token, expiresIn };
    }

    async getProfile(userId: string) {
        const user = await this.userRepository.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        return {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
        };
    }

    async updateProfile(userId: string, data: UpdateProfileDto) {
        // Validate input
        const dto = plainToClass(UpdateProfileDto, data);
        const errors = await validate(dto);
        if (errors.length > 0) {
            const messages = errors
                .map(e => Object.values(e.constraints || {}).join(', '))
                .join('; ');
            throw new Error(messages);
        }

        const user = await this.userRepository.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        const updateData: Partial<{ firstName: string; lastName: string }> = {};
        if (data.firstName) updateData.firstName = data.firstName;
        if (data.lastName) updateData.lastName = data.lastName;

        const updated = await this.userRepository.update(userId, updateData);

        return {
            id: updated.id,
            email: updated.email,
            firstName: updated.firstName,
            lastName: updated.lastName,
        };
    }
}