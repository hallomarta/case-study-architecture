import type { ErrorFilter } from '@inversifyjs/framework-core';
import { CatchError } from '@inversifyjs/framework-core';
import type { Request, Response } from 'express';
import { HttpError, ValidationError } from '../lib/errors';
import { logger } from '../lib/logger';

/**
 * Global error filter for the Inversify HTTP adapter.
 * Catches all errors and returns appropriate HTTP responses.
 *
 * The @CatchError() decorator without arguments catches ALL errors (catch-all).
 * Note: @CatchError applies @injectable internally, so we don't need to add it.
 */
@CatchError()
export class GlobalErrorFilter
    implements ErrorFilter<Error, Request, Response, void>
{
    catch(error: Error, _request: Request, response: Response): void {
        logger.error({ err: error, name: error.name }, error.message);

        // Handle validation errors with field details
        if (error instanceof ValidationError) {
            response.status(error.statusCode).json({ errors: error.errors });
            return;
        }

        // Handle known HTTP errors
        if (error instanceof HttpError) {
            response.status(error.statusCode).json({ error: error.message });
            return;
        }

        // Unknown errors - don't leak details in production
        const statusCode = 500;
        response.status(statusCode).json({
            error:
                process.env.NODE_ENV === 'production'
                    ? 'Internal server error'
                    : error.message,
            ...(process.env.NODE_ENV !== 'production' && {
                stack: error.stack,
            }),
        });
    }
}
