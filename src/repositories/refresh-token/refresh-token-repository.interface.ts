import { RefreshToken } from "../../entities/refresh-token";

/**
 * DTO for creating a refresh token
 */
export interface CreateRefreshTokenDto {
  token: string; // Hashed token
  userId: string;
  expiresAt: Date;
}

/**
 * Refresh token repository interface
 * Abstracts database access for refresh token entities
 */
export interface RefreshTokenRepository {
  findByToken(token: string): Promise<RefreshToken | null>;
  findByUserId(userId: string): Promise<RefreshToken | null>;
  create(tokenData: CreateRefreshTokenDto): Promise<RefreshToken>;
  deleteByUserId(userId: string): Promise<void>;
  delete(id: string): Promise<void>;
  deleteExpired(): Promise<void>;
}
