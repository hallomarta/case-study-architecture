import { LoginAttempt } from "../../entities/login-attempt";

/**
 * Login attempt repository interface
 * Abstracts database access for login attempt entities
 */
export interface LoginAttemptRepository {
  /**
   * Finds a login attempt record by identifier (email)
   * @param identifier - The email address to search for
   * @returns The login attempt record if found, null otherwise
   */
  findByIdentifier(identifier: string): Promise<LoginAttempt | null>;

  /**
   * Creates or updates a login attempt record
   * @param identifier - The email address
   * @param attempts - The number of failed attempts
   * @param blockedUntil - Optional date when the block expires
   * @returns The created or updated login attempt entity
   */
  createOrUpdate(
    identifier: string,
    attempts: number,
    blockedUntil?: Date | null
  ): Promise<LoginAttempt>;

  /**
   * Resets the attempt counter for an identifier (on successful login)
   * @param identifier - The email address
   */
  resetAttempts(identifier: string): Promise<void>;

  /**
   * Deletes expired login attempt records (cleanup)
   */
  deleteExpired(): Promise<void>;
}
