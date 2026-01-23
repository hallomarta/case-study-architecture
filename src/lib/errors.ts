import type { ZodError } from 'zod';

/**
 * Base HTTP error class with status code
 */
export class HttpError extends Error {
    constructor(
        public readonly statusCode: number,
        message: string
    ) {
        super(message);
        this.name = 'HttpError';
    }
}

export class BadRequestError extends HttpError {
    constructor(message = 'Bad request') {
        super(400, message);
        this.name = 'BadRequestError';
    }
}

export class UnauthorizedError extends HttpError {
    constructor(message = 'Unauthorized') {
        super(401, message);
        this.name = 'UnauthorizedError';
    }
}

export class NotFoundError extends HttpError {
    constructor(message = 'Not found') {
        super(404, message);
        this.name = 'NotFoundError';
    }
}

export class ConflictError extends HttpError {
    constructor(message = 'Conflict') {
        super(409, message);
        this.name = 'ConflictError';
    }
}

// Domain-specific errors
export class EmailAlreadyExistsError extends ConflictError {
    constructor() {
        super('Email already exists');
        this.name = 'EmailAlreadyExistsError';
    }
}

export class InvalidCredentialsError extends UnauthorizedError {
    constructor() {
        super('Invalid email or password');
        this.name = 'InvalidCredentialsError';
    }
}

export class InvalidRefreshTokenError extends UnauthorizedError {
    constructor() {
        super('Invalid or expired refresh token');
        this.name = 'InvalidRefreshTokenError';
    }
}

export class InvalidResetTokenError extends BadRequestError {
    constructor() {
        super('Invalid or expired reset token');
        this.name = 'InvalidResetTokenError';
    }
}

export class UserNotFoundError extends NotFoundError {
    constructor() {
        super('User not found');
        this.name = 'UserNotFoundError';
    }
}

/**
 * Validation error with field-level details
 */
export class ValidationError extends BadRequestError {
    public readonly errors: { field: string; message: string }[];

    constructor(zodError: ZodError) {
        super('Validation failed');
        this.name = 'ValidationError';
        this.errors = zodError.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
        }));
    }
}
