import { BaseError } from "./base-error";

/**
 * Error thrown when authentication or authorization fails
 * Maps to HTTP 401 Unauthorized
 */
export class UnauthorizedError extends BaseError {
  constructor(message: string = "Invalid credentials") {
    super(message, "UnauthorizedError");
  }
}
