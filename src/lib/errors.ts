/**
 * Base class for all application errors
 */
export abstract class AppError extends Error {
    abstract statusCode: number;

    constructor(message: string) {
        super(message);
        this.name = this.constructor.name;
        
        // Fix prototype chain for instanceof checks
        Object.setPrototypeOf(this, new.target.prototype);
    }
}

export class ValidationError extends AppError {
    statusCode = 400;
    
    constructor(public errors: string[]) {
        super('Validation failed');
        Object.setPrototypeOf(this, ValidationError.prototype);
    }
}

export class AuthenticationError extends AppError {
    statusCode = 401;
    
    constructor(message: string = 'Authentication failed') {
        super(message);
        Object.setPrototypeOf(this, AuthenticationError.prototype);
    }
}

export class AuthorizationError extends AppError {
    statusCode = 403;
    
    constructor(message: string = 'Access forbidden') {
        super(message);
        Object.setPrototypeOf(this, AuthorizationError.prototype);
    }
}

export class NotFoundError extends AppError {
    statusCode = 404;
    
    constructor(message: string = 'Resource not found') {
        super(message);
        // Online fix
        Object.setPrototypeOf(this, NotFoundError.prototype);
    }
}

export class ConflictError extends AppError {
    statusCode = 409;
    
    constructor(message: string = 'Resource already exists') {
        super(message);
        Object.setPrototypeOf(this, ConflictError.prototype);
    }
}

export class InternalServerError extends AppError {
    statusCode = 500;
    
    constructor(message: string = 'Internal server error') {
        super(message);
        Object.setPrototypeOf(this, InternalServerError.prototype);
    }
}
