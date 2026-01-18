import { injectable, inject } from "inversify";
import { DataSource, LessThan } from "typeorm";
import { PasswordResetToken } from "../../entities/password-reset-token";
import {
  PasswordResetTokenRepository,
  CreatePasswordResetTokenDto,
} from "./password-reset-token-repository.interface";
import { TYPES } from "../../common/types";

@injectable()
export class PasswordResetTokenRepositoryImpl
  implements PasswordResetTokenRepository
{
  constructor(@inject(TYPES.DB) private dataSource: DataSource) {}

  /**
   * Finds a password reset token by hashed token value
   * @param token - The hashed token to search for
   * @returns The password reset token if found, null otherwise
   */
  async findByToken(token: string): Promise<PasswordResetToken | null> {
    const repository = this.dataSource.getRepository(PasswordResetToken);
    return repository.findOne({ where: { token } });
  }

  /**
   * Finds an active password reset token for a user
   * @param userId - The UUID of the user
   * @returns The password reset token if found, null otherwise
   */
  async findByUserId(userId: string): Promise<PasswordResetToken | null> {
    const repository = this.dataSource.getRepository(PasswordResetToken);
    return repository.findOne({
      where: { userId },
      order: { createdAt: "DESC" },
    });
  }

  /**
   * Creates a new password reset token in the database
   * @param tokenData - The password reset token data to create
   * @returns The created password reset token entity
   */
  async create(
    tokenData: CreatePasswordResetTokenDto
  ): Promise<PasswordResetToken> {
    const repository = this.dataSource.getRepository(PasswordResetToken);
    const passwordResetToken = repository.create(tokenData);
    return await repository.save(passwordResetToken);
  }

  /**
   * Deletes all password reset tokens for a user (invalidation)
   * @param userId - The UUID of the user
   */
  async deleteByUserId(userId: string): Promise<void> {
    const repository = this.dataSource.getRepository(PasswordResetToken);
    await repository.delete({ userId });
  }

  /**
   * Deletes a specific password reset token by ID
   * @param id - The UUID of the password reset token
   */
  async delete(id: string): Promise<void> {
    const repository = this.dataSource.getRepository(PasswordResetToken);
    await repository.delete({ id });
  }

  /**
   * Deletes all expired password reset tokens (cleanup)
   */
  async deleteExpired(): Promise<void> {
    const repository = this.dataSource.getRepository(PasswordResetToken);
    const now = new Date();
    await repository.delete({ expiresAt: LessThan(now) });
  }

  /**
   * Marks a password reset token as used
   * @param id - The UUID of the password reset token
   */
  async markAsUsed(id: string): Promise<void> {
    const repository = this.dataSource.getRepository(PasswordResetToken);
    await repository.update(id, { usedAt: new Date() });
  }
}
