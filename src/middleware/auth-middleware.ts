import { RequestHandler } from 'express';
import { createHmac } from 'crypto';

// ─── JWT Payload ──────────────────────────────────────────────────────────────

export interface JwtPayload {
    userId: string;
    email: string;
    exp?: number;
    iat?: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function base64UrlDecode(input: string): string {
    // Restore standard base64 padding and characters
    const padded = input.replace(/-/g, '+').replace(/_/g, '/');
    const padding = (4 - (padded.length % 4)) % 4;
    return Buffer.from(padded + '='.repeat(padding), 'base64').toString('utf8');
}

/**
 * Verifies an HS256 JWT token and returns the decoded payload.
 * Throws a descriptive error string on any failure.
 */
function verifyJwt(token: string, secret: string): JwtPayload {
    const parts = token.split('.');
    if (parts.length !== 3) {
        throw new Error('malformed');
    }

    const [headerB64, payloadB64, signatureB64] = parts;

    // Verify signature
    const signingInput = `${headerB64}.${payloadB64}`;
    const expectedSig = createHmac('sha256', secret)
        .update(signingInput)
        .digest('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

    if (expectedSig !== signatureB64) {
        throw new Error('malformed');
    }

    // Decode and parse payload
    let payload: JwtPayload;
    try {
        payload = JSON.parse(base64UrlDecode(payloadB64)) as JwtPayload;
    } catch {
        throw new Error('malformed');
    }

    // Check expiry
    if (payload.exp !== undefined && Math.floor(Date.now() / 1000) > payload.exp) {
        throw new Error('expired');
    }

    return payload;
}

// ─── Middleware ───────────────────────────────────────────────────────────────

export const authMiddleware: RequestHandler = (req, res, next): void => {
    const authHeader = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
    }

    const token = authHeader.slice(7); // strip "Bearer "

    const secret = process.env.JWT_SECRET;
    if (!secret) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
    }

    try {
        const payload = verifyJwt(token, secret);
        res.locals.user = payload;
        next();
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : '';
        if (message === 'expired') {
            res.status(401).json({ error: 'Token expired' });
        } else {
            res.status(401).json({ error: 'Unauthorized' });
        }
    }
};
