import { PasswordResetToken } from "../../entities/password-reset-token";

/**
 * DTO for creating a password reset token
 */
export interface CreatePasswordResetTokenDto {
  token: string; // Hashed token
  userId: string;
  expiresAt: Date;
}

/**
 * Password reset token repository interface
 * Abstracts database access for password reset token entities
 */
export interface PasswordResetTokenRepository {
  findByToken(token: string): Promise<PasswordResetToken | null>;
  findByUserId(userId: string): Promise<PasswordResetToken | null>;
  create(tokenData: CreatePasswordResetTokenDto): Promise<PasswordResetToken>;
  deleteByUserId(userId: string): Promise<void>;
  delete(id: string): Promise<void>;
  deleteExpired(): Promise<void>;
  markAsUsed(id: string): Promise<void>;
}
