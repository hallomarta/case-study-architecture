import { BaseError } from "./base-error";

/**
 * Error thrown when a resource conflict occurs (e.g., duplicate email)
 * Maps to HTTP 409 Conflict
 */
export class ConflictError extends BaseError {
  constructor(message: string) {
    super(message, "ConflictError");
  }
}
