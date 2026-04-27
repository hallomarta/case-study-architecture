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
        const payload = jwt.verify(token, secret) as JwtPayload;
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
