import { injectable, inject } from "inversify";
import { DataSource, LessThan } from "typeorm";
import { LoginAttempt } from "../../entities/login-attempt";
import { LoginAttemptRepository } from "./login-attempt-repository.interface";
import { TYPES } from "../../common/types";

@injectable()
export class LoginAttemptRepositoryImpl implements LoginAttemptRepository {
  constructor(@inject(TYPES.DB) private dataSource: DataSource) {}

  /**
   * Finds a login attempt record by identifier (email)
   * @param identifier - The email address to search for
   * @returns The login attempt record if found, null otherwise
   */
  async findByIdentifier(identifier: string): Promise<LoginAttempt | null> {
    const repository = this.dataSource.getRepository(LoginAttempt);
    return repository.findOne({ where: { identifier } });
  }

  /**
   * Creates or updates a login attempt record
   * @param identifier - The email address
   * @param attempts - The number of failed attempts
   * @param blockedUntil - Optional date when the block expires
   * @returns The created or updated login attempt entity
   */
  async createOrUpdate(
    identifier: string,
    attempts: number,
    blockedUntil?: Date | null
  ): Promise<LoginAttempt> {
    const repository = this.dataSource.getRepository(LoginAttempt);
    const existing = await this.findByIdentifier(identifier);

    if (existing) {
      existing.attempts = attempts;
      existing.blockedUntil = blockedUntil ?? null;
      return await repository.save(existing);
    }

    const loginAttempt = repository.create({
      identifier,
      attempts,
      blockedUntil: blockedUntil ?? null,
    });
    return await repository.save(loginAttempt);
  }

  /**
   * Resets the attempt counter for an identifier (on successful login)
   * @param identifier - The email address
   */
  async resetAttempts(identifier: string): Promise<void> {
    const repository = this.dataSource.getRepository(LoginAttempt);
    const existing = await this.findByIdentifier(identifier);

    if (existing) {
      existing.attempts = 0;
      existing.blockedUntil = null;
      await repository.save(existing);
    }
  }

  /**
   * Deletes expired login attempt records (cleanup)
   * Removes records where blockedUntil is in the past
   */
  async deleteExpired(): Promise<void> {
    const repository = this.dataSource.getRepository(LoginAttempt);
    const now = new Date();
    await repository.delete({
      blockedUntil: LessThan(now),
    });
  }
}
