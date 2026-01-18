import { injectable, inject } from 'inversify';
import { DataSource, QueryFailedError } from 'typeorm';
import { User } from '../entities/user';

// DTOs defined inline as they don't exist elsewhere
export interface CreateUserDto {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
}

export interface UpdateUserDto {
    firstName?: string;
    lastName?: string;
}

export interface UserRepository {
    findByEmail(email: string): Promise<User | null>;
    findById(id: string): Promise<User | null>;
    create(userData: CreateUserDto): Promise<User>;
    update(id: string, userData: UpdateUserDto): Promise<User>;
}

/**
 * PostgreSQL unique constraint violation error code
 */
const UNIQUE_VIOLATION_ERROR_CODE = '23505';

/**
 * Type guard to check if error is a PostgreSQL unique constraint violation
 */
function isUniqueConstraintError(
    error: unknown
): error is QueryFailedError & { code: string } {
    return (
        error instanceof QueryFailedError &&
        'code' in error &&
        (error as { code: string }).code === UNIQUE_VIOLATION_ERROR_CODE
    );
}

@injectable()
export class UserRepositoryImpl implements UserRepository {
    constructor(@inject(Symbol.for('DB')) private dataSource: DataSource) {}

    /**
     * Finds a user by email address
     * @param email - The email address to search for
     * @returns The user if found, null otherwise
     */
    async findByEmail(email: string): Promise<User | null> {
        const repository = this.dataSource.getRepository(User);
        return repository.findOne({ where: { email } });
    }

    /**
     * Finds a user by ID
     * @param id - The UUID of the user
     * @returns The user if found, null otherwise
     */
    async findById(id: string): Promise<User | null> {
        const repository = this.dataSource.getRepository(User);
        return repository.findOne({ where: { id } });
    }

    /**
     * Creates a new user in the database
     * @param userData - The user data to create
     * @returns The created user entity
     * @throws Error if email already exists (unique constraint violation)
     */
    async create(userData: CreateUserDto): Promise<User> {
        const repository = this.dataSource.getRepository(User);
        try {
            const user = repository.create(userData);
            return await repository.save(user);
        } catch (error) {
            if (isUniqueConstraintError(error)) {
                throw new Error(
                    `User with email ${userData.email} already exists`
                );
            }
            throw error;
        }
    }

    /**
     * Updates an existing user in the database
     * @param id - The UUID of the user to update
     * @param userData - The fields to update (firstName and/or lastName)
     * @returns The updated user entity
     * @throws Error if user with the given ID is not found
     */
    async update(id: string, userData: UpdateUserDto): Promise<User> {
        const repository = this.dataSource.getRepository(User);
        const user = await this.findById(id);

        if (!user) {
            throw new Error(`User with id ${id} not found`);
        }

        Object.assign(user, userData);
        return await repository.save(user);
    }
}
