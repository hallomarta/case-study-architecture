import { injectable, inject } from 'inversify';
import { DataSource, Repository } from 'typeorm';
import { User } from '../entities/user';
import { TYPES } from '../lib';

/**
 * User Repository Interface
 * Defines all database operations for User entity
 */
export interface UserRepository {
    findByEmail(email: string): Promise<User | null>;
    findById(id: string): Promise<User | null>;
    create(userData: {
        email: string;
        password: string;
        firstName: string;
        lastName: string;
    }): Promise<User>;
    update(
        id: string,
        userData: { firstName?: string; lastName?: string }
    ): Promise<User | null>;
}

/**
 * User Repository Implementation
 * Uses TypeORM to interact with the database
 */
@injectable()
export class UserRepositoryImpl implements UserRepository {
    private repository: Repository<User>;

    constructor(@inject(TYPES.DB) private dataSource: DataSource) {
        this.repository = dataSource.getRepository(User);
    }

    /**
     * Find a user by email address
     */
    async findByEmail(email: string): Promise<User | null> {
        const user = await this.repository.findOne({
            where: { email },
        });
        return user;
    }

    /**
     * Find a user by ID
     */
    async findById(id: string): Promise<User | null> {
        const user = await this.repository.findOne({
            where: { id },
        });
        return user;
    }

    /**
     * Create a new user
     */
    async create(userData: {
        email: string;
        password: string;
        firstName: string;
        lastName: string;
    }): Promise<User> {
        const user = this.repository.create(userData);
        const savedUser = await this.repository.save(user);
        return savedUser;
    }

    /**
     * Update an existing user
     */
    async update(
        id: string,
        userData: { firstName?: string; lastName?: string }
    ): Promise<User | null> {
        await this.repository.update(id, userData);
        const updatedUser = await this.findById(id);        
        return updatedUser;
    }
}
