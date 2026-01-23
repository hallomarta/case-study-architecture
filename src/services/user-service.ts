import { injectable, inject } from 'inversify';
import { TYPES } from '../lib/types';
import type { UserRepository } from '../repositories/user-repository';
import type { PasswordManagerService } from './password-manager-service';
import type { RegisterUserDto } from '../schemas/user.schema';
import type { User } from '../entities/user';

export interface UserService {
    register(
        userData: RegisterUserDto
    ): Promise<Omit<User, 'password'>>;
}

export class EmailAlreadyExistsError extends Error {
    constructor() {
        super('Email already exists');
        this.name = 'EmailAlreadyExistsError';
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
}
