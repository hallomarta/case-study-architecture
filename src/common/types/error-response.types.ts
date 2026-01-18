/**
 * Shared type definitions for error responses
 * Ensures consistent error response format across the application
 */

/**
 * Standard error response structure
 * Used by error handler middleware and controllers
 */
export interface ErrorResponse {
  error: {
    message: string;
    code?: string;
  };
}

/**
 * Rate limit error response structure
 * Extends standard error response with retryAfter field
 */
export interface RateLimitErrorResponse extends ErrorResponse {
  error: {
    message: string;
    code?: string;
    retryAfter?: number;
  };
}
