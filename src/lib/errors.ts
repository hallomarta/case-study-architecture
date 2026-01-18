// ============================================
// Custom Error Classes
// ============================================

/**
 * Base class for all application errors
 */
export abstract class AppError extends Error {
    abstract statusCode: number;

    constructor(message: string) {
        super(message);
        this.name = this.constructor.name;
        Error.captureStackTrace(this, this.constructor);
    }
}

/**
 * Validation errors (400)
 */
export class ValidationError extends AppError {
    statusCode = 400;
    
    constructor(public errors: string[]) {
        super('Validation failed');
    }
}

/**
 * Authentication errors (401)
 */
export class AuthenticationError extends AppError {
    statusCode = 401;
    
    constructor(message: string = 'Authentication failed') {
        super(message);
    }
}

/**
 * Authorization errors (403)
 */
export class AuthorizationError extends AppError {
    statusCode = 403;
    
    constructor(message: string = 'Access forbidden') {
        super(message);
    }
}

/**
 * Not found errors (404)
 */
export class NotFoundError extends AppError {
    statusCode = 404;
    
    constructor(message: string = 'Resource not found') {
        super(message);
    }
}

/**
 * Conflict errors (409) - e.g., duplicate email
 */
export class ConflictError extends AppError {
    statusCode = 409;
    
    constructor(message: string = 'Resource already exists') {
        super(message);
    }
}

/**
 * Internal server errors (500)
 */
export class InternalServerError extends AppError {
    statusCode = 500;
    
    constructor(message: string = 'Internal server error') {
        super(message);
    }
}
