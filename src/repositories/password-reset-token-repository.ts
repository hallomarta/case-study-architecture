import { randomBytes, createHash } from 'node:crypto';
import { inject, injectable } from 'inversify';
import { LessThan, type DataSource, type Repository } from 'typeorm';
import { PasswordResetToken } from '../entities/password-reset-token';
import { TYPES } from '../lib/types';

export interface PasswordResetTokenRepository {
    create(userId: string, expiresAt: Date): Promise<{ token: string }>;
    findByToken(token: string): Promise<PasswordResetToken | null>;
    markAsUsed(token: string): Promise<void>;
    deleteExpired(): Promise<void>;
}

@injectable()
export class PasswordResetTokenRepositoryImpl
    implements PasswordResetTokenRepository
{
    private repository: Repository<PasswordResetToken>;

    constructor(@inject(TYPES.DB) dataSource: DataSource) {
        this.repository = dataSource.getRepository(PasswordResetToken);
    }

    /**
     * Creates a new password reset token for the given user.
     * Returns the plain token (to be sent via email).
     * The hashed token is stored in the database.
     */
    async create(
        userId: string,
        expiresAt: Date
    ): Promise<{ token: string }> {
        // Generate a random token
        const plainToken = randomBytes(32).toString('hex');

        // Hash the token before storing (like we do with refresh tokens)
        const hashedToken = this.hashToken(plainToken);

        const resetToken = this.repository.create({
            token: hashedToken,
            userId,
            expiresAt,
            used: false,
        });

        await this.repository.save(resetToken);

        return { token: plainToken };
    }

    /**
     * Finds a valid (unused, not expired) password reset token.
     */
    async findByToken(token: string): Promise<PasswordResetToken | null> {
        const hashedToken = this.hashToken(token);

        const resetToken = await this.repository.findOne({
            where: {
                token: hashedToken,
                used: false,
            },
        });

        if (!resetToken) {
            return null;
        }

        // Check if token has expired
        if (new Date() > resetToken.expiresAt) {
            return null;
        }

        return resetToken;
    }

    /**
     * Marks a token as used (prevents reuse).
     */
    async markAsUsed(token: string): Promise<void> {
        const hashedToken = this.hashToken(token);

        await this.repository.update(
            { token: hashedToken },
            { used: true }
        );
    }

    /**
     * Deletes all expired tokens (cleanup).
     */
    async deleteExpired(): Promise<void> {
        await this.repository.delete({
            expiresAt: LessThan(new Date()),
        });
    }

    /**
     * Hashes a token using SHA-256.
     */
    private hashToken(token: string): string {
        return createHash('sha256').update(token).digest('hex');
    }
}
