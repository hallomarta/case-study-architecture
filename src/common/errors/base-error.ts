/**
 * Base error class for all custom application errors
 * Provides consistent error structure and prototype chain
 */
export abstract class BaseError extends Error {
  public readonly name: string;

  constructor(message: string, errorName: string) {
    super(message);
    this.name = errorName;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}
