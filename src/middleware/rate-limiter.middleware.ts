import type { Middleware } from '@inversifyjs/framework-core';
import type { NextFunction, Request, Response } from 'express';
import rateLimit, { type RateLimitRequestHandler } from 'express-rate-limit';
import { injectable } from 'inversify';
import { env } from '../config';

/**
 * Injectable rate limiter middleware for auth endpoints.
 * Use with @ApplyMiddleware(TYPES.AuthRateLimiter) decorator.
 *
 * Configuration via environment:
 * - RATE_LIMIT_WINDOW_MS: Time window in milliseconds (default: 15 minutes)
 * - RATE_LIMIT_MAX_REQUESTS: Max requests per window (default: 5, 0 to disable)
 */
@injectable()
export class AuthRateLimiter
    implements Middleware<Request, Response, NextFunction, void>
{
    private limiter: RateLimitRequestHandler;

    constructor() {
        this.limiter = rateLimit({
            windowMs: env.RATE_LIMIT_WINDOW_MS,
            max: env.RATE_LIMIT_MAX_REQUESTS,
            message: { error: 'Too many attempts, try again later' },
            skip: () => env.RATE_LIMIT_MAX_REQUESTS === 0,
            standardHeaders: true,
            legacyHeaders: false,
        });
    }

    execute(req: Request, res: Response, next: NextFunction): void {
        this.limiter(req, res, next);
    }
}
