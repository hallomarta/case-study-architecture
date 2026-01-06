import { inject, injectable } from "inversify";
import { DataSource, Repository } from "typeorm";

import { RefreshToken } from "../entities/refresh-token";
import { TYPES } from "../lib";

@injectable()
export class RefreshTokenRepository {
  private repo: Repository<RefreshToken>;

  constructor(@inject(TYPES.DB) private dataSource: DataSource) {
    this.repo = this.dataSource.getRepository(RefreshToken);
  }

  async createToken(userId: string, token: string, expiresAt: Date) {
    const refreshToken = this.repo.create({
      user: { id: userId },
      token,
      expiresAt,
    });
    return this.repo.save(refreshToken);
  }

  async findByToken(token: string) {
    return this.repo.findOne({ where: { token }, relations: ["user"] });
  }

  async deleteById(id: string) {
    return this.repo.delete({ id });
  }

  async deleteByToken(token: string) {
    return this.repo.delete({ token });
  }
}
