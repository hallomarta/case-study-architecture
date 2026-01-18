import { injectable, inject } from "inversify";
import { DataSource, QueryFailedError } from "typeorm";
import { User } from "../../entities/user";
import { CreateUserDto, UpdateUserDto } from "../../dto/user";
import { UserRepository } from "./user-repository.interface";
import { TYPES } from "../../common/types";
import { ConflictError, NotFoundError } from "../../common/errors";

/**
 * PostgreSQL unique constraint violation error code
 */
const UNIQUE_VIOLATION_ERROR_CODE = "23505";

/**
 * Type guard to check if error is a PostgreSQL unique constraint violation
 */
function isUniqueConstraintError(
  error: unknown
): error is QueryFailedError & { code: string } {
  return (
    error instanceof QueryFailedError &&
    "code" in error &&
    (error as { code: string }).code === UNIQUE_VIOLATION_ERROR_CODE
  );
}

@injectable()
export class UserRepositoryImpl implements UserRepository {
  constructor(@inject(TYPES.DB) private dataSource: DataSource) {}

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
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictError(
          `User with email ${userData.email} already exists`
        );
      }
      throw error;
    }
  }

  /**
   * Updates an existing user in the database
   * @param id - The UUID of the user to update
   * @param userData - The fields to update (firstName and/or lastName, or password)
   * @returns The updated user entity
   * @throws NotFoundError if user with the given ID is not found
   */
  async update(id: string, userData: UpdateUserDto): Promise<User> {
    const repository = this.dataSource.getRepository(User);

    // Use TypeORM's update method for better type safety and performance
    const result = await repository.update(id, userData);

    if (result.affected === 0) {
      throw new NotFoundError(`User with id ${id} not found`);
    }

    // Fetch and return the updated user
    const updatedUser = await this.findById(id);
    if (!updatedUser) {
      // This should never happen, but handle it defensively
      throw new NotFoundError(`User with id ${id} not found after update`);
    }

    return updatedUser;
  }
}
