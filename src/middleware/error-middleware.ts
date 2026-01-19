import { Request, Response, NextFunction } from 'express';
import { AppError, ValidationError } from '../lib/errors';
import { Logger } from '../lib/logger';

export function errorMiddleware(logger: Logger) {
  return (err: Error, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      return next(err);
    }

    if (err instanceof ValidationError) {
      logger.warn('Validation error', {
        path: req.path,
        method: req.method,
        errors: err.errors,
      });

      return res.status(err.statusCode).json({
        status: 'error',
        message: err.message,
        errors: err.errors,
      });
    }

    if (err instanceof AppError) {
      logger.warn('Application error', {
        path: req.path,
        method: req.method,
        statusCode: err.statusCode,
        message: err.message,
      });

      return res.status(err.statusCode).json({
        status: 'error',
        message: err.message,
      });
    }

    logger.error('Unexpected error', {
      path: req.path,
      method: req.method,
      error: err.message,
      stack: err.stack,
    });

    return res.status(500).json({
      status: 'error',
      message: 'Internal server error',
    });
  };
}
