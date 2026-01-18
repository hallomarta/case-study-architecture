import { BaseError } from "./base-error";

/**
 * Error thrown when rate limit is exceeded
 * HTTP Status: 429 Too Many Requests
 */
export class TooManyRequestsError extends BaseError {
  public readonly statusCode: number = 429;
  public readonly retryAfter?: number;

  constructor(message: string, retryAfter?: number) {
    super(message, "TooManyRequestsError");
    this.retryAfter = retryAfter;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
