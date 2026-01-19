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
            accessToken: {
                type: 'string',
                example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
                description: 'JWT access token (expires in 15 minutes)',
            },
            refreshToken: {
                type: 'string',
                example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
                description: 'JWT refresh token (expires in 7 days, used to get new access tokens)',
            },
            expiresAt: {
                type: 'number',
                example: 1737292800,
                description: 'Unix timestamp (seconds) when the access token expires. Server time to avoid clock skew.',
            },
            user: {
                $ref: '#/components/schemas/User',
            },
        },
    },
    RefreshTokenRequest: {
        type: 'object',
        required: ['refreshToken'],
        properties: {
            refreshToken: {
                type: 'string',
                example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
                description: 'Refresh token received from login',
            },
            expiresAt: {
                type: 'number',
                example: 1737292800,
                description: 'Unix timestamp (seconds) when the token expires',
            },
        },
    },
    RefreshTokenResponse: {
        type: 'object',
        properties: {
            accessToken: {
                type: 'string',
                example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
                description: 'New JWT access token (expires in 15 minutes)',
            },
            expiresIn: {
                type: 'number',
                example: 900,
                description: 'Token expiration in seconds (15 minutes)',
            },
        },
    },
    LogoutRequest: {
        type: 'object',
        required: ['refreshToken'],
        properties: {
            refreshToken: {
                type: 'string',
                example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
                description: 'Refresh token to revoke',
            },
        },
    },
    SuccessMessage: {
        type: 'object',
        properties: {
            message: {
                type: 'string',
                example: 'Logged out successfully',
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
