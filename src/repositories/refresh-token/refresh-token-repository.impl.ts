import { injectable, inject } from "inversify";
import { DataSource, LessThan } from "typeorm";
import { RefreshToken } from "../../entities/refresh-token";
import {
  RefreshTokenRepository,
  CreateRefreshTokenDto,
} from "./refresh-token-repository.interface";
import { TYPES } from "../../common/types";

@injectable()
export class RefreshTokenRepositoryImpl implements RefreshTokenRepository {
  constructor(@inject(TYPES.DB) private dataSource: DataSource) {}

  /**
   * Finds a refresh token by hashed token value
   * @param token - The hashed token to search for
   * @returns The refresh token if found, null otherwise
   */
  async findByToken(token: string): Promise<RefreshToken | null> {
    const repository = this.dataSource.getRepository(RefreshToken);
    return repository.findOne({ where: { token } });
  }

  /**
   * Finds an active refresh token for a user
   * @param userId - The UUID of the user
   * @returns The refresh token if found, null otherwise
   */
  async findByUserId(userId: string): Promise<RefreshToken | null> {
    const repository = this.dataSource.getRepository(RefreshToken);
    return repository.findOne({
      where: { userId },
      order: { createdAt: "DESC" },
    });
  }

  /**
   * Creates a new refresh token in the database
   * @param tokenData - The refresh token data to create
   * @returns The created refresh token entity
   */
  async create(tokenData: CreateRefreshTokenDto): Promise<RefreshToken> {
    const repository = this.dataSource.getRepository(RefreshToken);
    const refreshToken = repository.create(tokenData);
    return await repository.save(refreshToken);
  }

  /**
   * Deletes all refresh tokens for a user (revocation)
   * @param userId - The UUID of the user
   */
  async deleteByUserId(userId: string): Promise<void> {
    const repository = this.dataSource.getRepository(RefreshToken);
    await repository.delete({ userId });
  }

  /**
   * Deletes a specific refresh token by ID
   * @param id - The UUID of the refresh token
   */
  async delete(id: string): Promise<void> {
    const repository = this.dataSource.getRepository(RefreshToken);
    await repository.delete({ id });
  }

  /**
   * Deletes all expired refresh tokens (cleanup)
   */
  async deleteExpired(): Promise<void> {
    const repository = this.dataSource.getRepository(RefreshToken);
    const now = new Date();
    await repository.delete({ expiresAt: LessThan(now) });
  }
}
