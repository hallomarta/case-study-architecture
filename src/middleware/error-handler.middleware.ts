import type { NextFunction, Request, Response } from 'express';
import { HttpError, ValidationError } from '../lib/errors';
import { logger } from '../lib/logger';

/**
 * Global error handler middleware
 * Must be registered last to catch all unhandled errors
 */
export function errorHandler(
    err: Error,
    _req: Request,
    res: Response,
    _next: NextFunction
): void {
    logger.error({ err, name: err.name }, err.message);

    // Handle validation errors with field details
    if (err instanceof ValidationError) {
        res.status(err.statusCode).json({ errors: err.errors });
        return;
    }

    // Handle known HTTP errors
    if (err instanceof HttpError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
    }

    // Unknown errors - don't leak details in production
    const statusCode = 500;
    res.status(statusCode).json({
        error:
            process.env.NODE_ENV === 'production'
                ? 'Internal server error'
                : err.message,
        ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
    });
}

/**
 * 404 Not Found handler
 * Catches requests to undefined routes
 */
export function notFoundHandler(_req: Request, res: Response): void {
    res.status(404).json({ error: 'Not found' });
}
