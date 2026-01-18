import { Request, Response, NextFunction } from "express";
import {
  ValidationError,
  UnauthorizedError,
  NotFoundError,
  ConflictError,
  TooManyRequestsError,
} from "../../common/errors";
import {
  ErrorResponse,
  RateLimitErrorResponse,
} from "../../common/types/error-response.types";

/**
 * Centralized error handler middleware
 * Maps domain errors to HTTP status codes and consistent response format
 */
export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Prevent double-sending response if headers already sent
  if (res.headersSent) {
    return next(err);
  }

  // Determine HTTP status code based on error type
  let statusCode = 500;
  let errorCode: string | undefined;

  if (err instanceof ValidationError) {
    statusCode = 400;
    errorCode = "ValidationError";
  } else if (err instanceof UnauthorizedError) {
    statusCode = 401;
    errorCode = "UnauthorizedError";
  } else if (err instanceof NotFoundError) {
    statusCode = 404;
    errorCode = "NotFoundError";
  } else if (err instanceof ConflictError) {
    statusCode = 409;
    errorCode = "ConflictError";
  } else if (err instanceof TooManyRequestsError) {
    statusCode = 429;
    errorCode = "TooManyRequestsError";
  } else {
    // Generic error - 500 Internal Server Error
    statusCode = 500;
    errorCode = err.name !== "Error" ? err.name : undefined;
  }

  // Build response object
  let response: ErrorResponse | RateLimitErrorResponse;

  if (err instanceof TooManyRequestsError && err.retryAfter) {
    // Rate limit error with retryAfter
    response = {
      error: {
        message: err.message || "Internal server error",
        ...(errorCode && { code: errorCode }),
        retryAfter: Math.ceil(err.retryAfter),
      },
    };
  } else {
    // Standard error response
    response = {
      error: {
        message: err.message || "Internal server error",
        ...(errorCode && { code: errorCode }),
      },
    };
  }

  // Return consistent error response format
  res.status(statusCode).json(response);
};
