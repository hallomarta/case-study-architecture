import type { Middleware } from '@inversifyjs/framework-core';
import type { NextFunction, Request, Response } from 'express';
import { injectable } from 'inversify';
import jwt from 'jsonwebtoken';
import { env } from '../config';

export interface JwtPayload {
    userId: string;
    email: string;
}

export interface AuthenticatedRequest extends Request {
    user: JwtPayload;
}

/**
 * Injectable auth middleware for protected routes.
 * Use with @ApplyMiddleware(TYPES.AuthMiddleware) decorator.
 */
@injectable()
export class AuthMiddleware
    implements Middleware<Request, Response, NextFunction, void>
{
    execute(req: Request, res: Response, next: NextFunction): void {
        try {
            // Extract token from Authorization header
            const authHeader = req.headers.authorization;
            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                res.status(401).json({ error: 'Authorization token required' });
                return;
            }

            const token = authHeader.substring(7); // Remove 'Bearer ' prefix

            // Verify token
            const decoded = jwt.verify(token, env.JWT_SECRET);

            // Attach decoded payload to request
            (req as AuthenticatedRequest).user = decoded as JwtPayload;

            next();
        } catch (error) {
            // Check TokenExpiredError first (it extends JsonWebTokenError)
            if (error instanceof jwt.TokenExpiredError) {
                res.status(401).json({ error: 'Token expired' });
                return;
            }
            if (error instanceof jwt.JsonWebTokenError) {
                res.status(401).json({ error: 'Invalid token' });
                return;
            }
            res.status(500).json({ error: 'Internal server error' });
        }
    }
}

// Keep the function export for backwards compatibility with index.ts
export function authMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
): void {
    const middleware = new AuthMiddleware();
    middleware.execute(req, res, next);
}
