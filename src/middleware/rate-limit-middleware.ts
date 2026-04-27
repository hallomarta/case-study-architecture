import rateLimit from 'express-rate-limit';
import { Request } from 'express';
import { normalizeEmail } from '../lib/validation';

/**
 * Rate limiter for login attempts.
 * Brute-force protection that limits attempts based on IP and email.
 */
export const loginRateLimiter = rateLimit({
    windowMs: parseInt(process.env.LOGIN_RATE_LIMIT_WINDOW_MS || '900000', 10), // Default 15 minutes
    max: parseInt(process.env.LOGIN_RATE_LIMIT_MAX_ATTEMPTS || '10', 10), // Default 10 attempts
    message: {
        error: 'Too many login attempts, please try again later.',
    },
    // The key is a combination of IP and normalized email to prevent targeted brute-force
    // and also general brute-force from the same IP.
    keyGenerator: (req: Request) => {
        const email =
            typeof req.body?.email === 'string'
                ? normalizeEmail(req.body.email)
                : 'anonymous';
        return `${req.ip}_${email}`;
    },
    // Only count failed attempts (status code >= 400)
    skipSuccessfulRequests: true,
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    validate: { default: false }, // Suppress validation warnings in this environment
});

/**
 * Rate limiter for password reset requests.
 * Prevents abuse of the reset token delivery system.
 */
export const passwordResetRateLimiter = rateLimit({
    windowMs: parseInt(
        process.env.PASSWORD_RESET_RATE_LIMIT_WINDOW_MS || '3600000',
        10
    ), // Default 1 hour
    max: parseInt(
        process.env.PASSWORD_RESET_RATE_LIMIT_MAX_ATTEMPTS || '5',
        10
    ), // Default 5 attempts per hour
    message: {
        error: 'Too many password reset requests, please try again later.',
    },
    keyGenerator: (req: Request) => {
        const email =
            typeof req.body?.email === 'string'
                ? normalizeEmail(req.body.email)
                : 'anonymous';
        return `${req.ip}_${email}`;
    },
    // We count all requests for password reset to prevent "fishing" or resource exhaustion
    skipSuccessfulRequests: false,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { default: false },
});
