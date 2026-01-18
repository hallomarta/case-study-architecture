import { injectable, inject } from 'inversify';
import { User } from '../entities/user';
import { UserRepository } from '../repositories/user-repository';
import { PasswordManagerService } from './password-manager-service';
import { JwtService } from './jwt-service';
import { TYPES } from '../lib';
import { 
    ValidationError, 
    ConflictError, 
    AuthenticationError,
    NotFoundError 
} from '../lib/errors';

export interface UserService {
    register(data: {
        email: string;
        password: string;
        firstName: string;
        lastName: string;
    }): Promise<User>;
    
    authenticate(email: string, password: string): Promise<{
        user: User;
        token: string;
    }>;
    
    getProfile(userId: string): Promise<User>;
    
    updateProfile(userId: string, data: {
        firstName?: string;
        lastName?: string;
    }): Promise<User>;
}

@injectable()
export class UserServiceImpl implements UserService {
    constructor(
        @inject(TYPES.UserRepository) 
        private userRepository: UserRepository,
        
        @inject(TYPES.PasswordManagerService)
        private passwordManager: PasswordManagerService,
        
        @inject(TYPES.JwtService)
        private jwtService: JwtService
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
        token: string;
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
        
        const token = this.jwtService.generateAccessToken(user.id);
        
        return { user, token };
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
        this.validateProfileUpdate(data);
        
        const existingUser = await this.userRepository.findById(userId);
        if (!existingUser) {
            throw new NotFoundError('User not found');
        }
        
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
        } else {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(data.email)) {
                errors.push('Invalid email format');
            }
        }
        
        if (!data.password) {
            errors.push('Password is required');
        } else {
            if (data.password.length < 8) {
                errors.push('Password must be at least 8 characters long');
            }
            
            const hasUpperCase = /[A-Z]/.test(data.password);
            const hasLowerCase = /[a-z]/.test(data.password);
            const hasNumber = /\d/.test(data.password);
            
            if (!hasUpperCase || !hasLowerCase || !hasNumber) {
                errors.push('Password must contain at least one uppercase letter, one lowercase letter, and one number');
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

    private validateProfileUpdate(data: {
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
