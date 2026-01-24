import { createHash, randomBytes } from 'node:crypto';
import { inject, injectable } from 'inversify';
import type { DataSource, Repository } from 'typeorm';
import { RefreshToken } from '../entities/refresh-token';
import { TYPES } from '../lib/types';

export interface RefreshTokenRepository {
    create(userId: string, expiresAt: Date): Promise<{ token: string }>;
    findByToken(token: string): Promise<RefreshToken | null>;
    revokeByToken(token: string): Promise<void>;
    revokeAllForUser(userId: string): Promise<void>;
}

@injectable()
export class RefreshTokenRepositoryImpl implements RefreshTokenRepository {
    private repository: Repository<RefreshToken>;

    constructor(@inject(TYPES.DB) dataSource: DataSource) {
        this.repository = dataSource.getRepository(RefreshToken);
    }

    /**
     * Generate a random token and store its hash.
     * Returns the plain token (to be sent to the client).
     * The hashed token is stored in the database.
     */
    async create(userId: string, expiresAt: Date): Promise<{ token: string }> {
        // Generate a random token
        const plainToken = randomBytes(32).toString('hex');

        // Hash the token before storing (never store tokens in plaintext)
        const hashedToken = this.hashToken(plainToken);

        const refreshToken = this.repository.create({
            token: hashedToken,
            userId,
            expiresAt,
            revoked: false,
        });

        await this.repository.save(refreshToken);

        return { token: plainToken };
    }

    /**
     * Find a valid (not expired, not revoked) refresh token.
     * The incoming token is hashed before lookup.
     */
    async findByToken(token: string): Promise<RefreshToken | null> {
        const hashedToken = this.hashToken(token);

        const refreshToken = await this.repository.findOne({
            where: { token: hashedToken, revoked: false },
        });

        if (!refreshToken) {
            return null;
        }

        // Check if expired
        if (refreshToken.expiresAt < new Date()) {
            return null;
        }

        return refreshToken;
    }

    /**
     * Revoke a specific refresh token.
     * The incoming token is hashed before lookup.
     */
    async revokeByToken(token: string): Promise<void> {
        const hashedToken = this.hashToken(token);
        await this.repository.update({ token: hashedToken }, { revoked: true });
    }

    /**
     * Revoke all refresh tokens for a user (logout everywhere)
     */
    async revokeAllForUser(userId: string): Promise<void> {
        await this.repository.update(
            { userId, revoked: false },
            { revoked: true }
        );
    }

    /**
     * Hashes a token using SHA-256.
     * This ensures tokens are never stored in plaintext in the database.
     */
    private hashToken(token: string): string {
        return createHash('sha256').update(token).digest('hex');
    }
}
