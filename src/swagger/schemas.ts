export const schemas = {
    User: {
        type: 'object',
        properties: {
            id: {
                type: 'string',
                format: 'uuid',
                example: '123e4567-e89b-12d3-a456-426614174000',
            },
            email: {
                type: 'string',
                format: 'email',
                example: 'john.doe@example.com',
            },
            firstName: {
                type: 'string',
                example: 'John',
            },
            lastName: {
                type: 'string',
                example: 'Doe',
            },
            createdAt: {
                type: 'string',
                format: 'date-time',
            },
            updatedAt: {
                type: 'string',
                format: 'date-time',
            },
        },
    },
    RegisterRequest: {
        type: 'object',
        required: ['email', 'password', 'firstName', 'lastName'],
        properties: {
            email: {
                type: 'string',
                format: 'email',
                example: 'john.doe@example.com',
            },
            password: {
                type: 'string',
                format: 'password',
                minLength: 8,
                example: 'Test123!',
                description: 'Must contain uppercase, lowercase, and number',
            },
            firstName: {
                type: 'string',
                minLength: 2,
                example: 'John',
            },
            lastName: {
                type: 'string',
                minLength: 2,
                example: 'Doe',
            },
        },
    },
    LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
            email: {
                type: 'string',
                format: 'email',
                example: 'john.doe@example.com',
            },
            password: {
                type: 'string',
                format: 'password',
                example: 'Test123!',
            },
        },
    },
    LoginResponse: {
        type: 'object',
        properties: {
            token: {
                type: 'string',
                example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
            },
            expiresIn: {
                type: 'number',
                example: 900,
                description: 'Token expiration in seconds (15 minutes)',
            },
            user: {
                $ref: '#/components/schemas/User',
            },
        },
    },
    UpdateProfileRequest: {
        type: 'object',
        properties: {
            firstName: {
                type: 'string',
                minLength: 2,
                example: 'Jane',
            },
            lastName: {
                type: 'string',
                minLength: 2,
                example: 'Smith',
            },
        },
    },
    Error: {
        type: 'object',
        properties: {
            error: {
                type: 'string',
                example: 'Invalid email or password',
            },
        },
    },
    ValidationError: {
        type: 'object',
        properties: {
            errors: {
                type: 'array',
                items: {
                    type: 'string',
                },
                example: ['Email is required', 'Password must be at least 8 characters'],
            },
        },
    },
};
