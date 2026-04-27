import { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';

// ─── JWT Payload ──────────────────────────────────────────────────────────────

export interface JwtPayload {
    userId: string;
    email: string;
    exp?: number;
    iat?: number;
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
        const payload = jwt.verify(token, secret, {
            algorithms: ['HS256'],
            issuer: process.env.JWT_ISSUER || 'case-study-api',
            audience: process.env.JWT_AUDIENCE || 'case-study-users',
        });

        if (!isValidPayload(payload)) {
            res.status(401).json({ error: 'Unauthorized' });
            return;
        }

        res.locals.user = payload;
        next();
    } catch (err: unknown) {
        if (err instanceof jwt.TokenExpiredError) {
            res.status(401).json({ error: 'Token expired' });
        } else {
            res.status(401).json({ error: 'Unauthorized' });
        }
        return;
    }
};

function isValidPayload(payload: unknown): payload is JwtPayload {
    if (typeof payload !== 'object' || payload === null) {
        return false;
    }

    const p = payload as Record<string, unknown>;

    if (typeof p.userId !== 'string' || p.userId.trim() === '') {
        return false;
    }

    if (typeof p.email !== 'string' || p.email.trim() === '') {
        return false;
    }

    return true;
}
