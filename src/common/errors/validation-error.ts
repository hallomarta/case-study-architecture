import { BaseError } from "./base-error";

/**
 * Error thrown when input validation fails
 * Maps to HTTP 400 Bad Request
 */
export class ValidationError extends BaseError {
  constructor(message: string) {
    super(message, "ValidationError");
  }
}
