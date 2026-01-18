import { BaseError } from "./base-error";

/**
 * Error thrown when a requested resource is not found
 * Maps to HTTP 404 Not Found
 */
export class NotFoundError extends BaseError {
  constructor(message: string) {
    super(message, "NotFoundError");
  }
}
