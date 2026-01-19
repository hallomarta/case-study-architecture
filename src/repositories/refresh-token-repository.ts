import { inject, injectable } from "inversify";
import { Repository, DataSource, LessThan } from "typeorm";
import { RefreshToken } from "../entities/refresh-token";

export interface CreateRefreshTokenData {
  token: string;
  userId: string;
  expiresAt: Date;
}

export interface RefreshTokenRepository {
  create(data: CreateRefreshTokenData): Promise<RefreshToken>;
  findByToken(token: string): Promise<RefreshToken | null>;
  revokeToken(token: string): Promise<boolean>;
  deleteExpiredTokens(): Promise<void>;
}

@injectable()
export class RefreshTokenRepositoryImpl implements RefreshTokenRepository {
  private repository: Repository<RefreshToken>;

  constructor(@inject(DataSource) dataSource: DataSource) {
    this.repository = dataSource.getRepository(RefreshToken);
  }

  async create(data: CreateRefreshTokenData) {
    const refreshToken = this.repository.create(data);
    return this.repository.save(refreshToken);
  }

  async findByToken(token: string) {
    return this.repository.findOne({
      where: { token, revoked: false },
      relations: ["user"],
    });
  }

  async revokeToken(token: string) {
    const refreshToken = await this.repository.findOne({ where: { token } });

    if (!refreshToken) {
      return false;
    }

    refreshToken.revoked = true;
    refreshToken.revokedAt = new Date();
    await this.repository.save(refreshToken);
    return true;
  }

  // future use for clean up purposes
  async deleteExpiredTokens(): Promise<void> {
    await this.repository.delete({
      expiresAt: LessThan(new Date()),
    });
  }
}
