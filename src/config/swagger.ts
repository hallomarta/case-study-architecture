import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'User Authentication API',
            version: '1.0.0',
            description:
                'A secure user authentication service with JWT-based authentication, refresh tokens, and password management.',
            contact: {
                name: 'API Support',
            },
        },
        servers: [
            {
                url: '/partner-app/api',
                description: 'API Server',
            },
        ],
        tags: [
            {
                name: 'Authentication',
                description: 'User authentication and session management',
            },
            {
                name: 'Profile',
                description: 'User profile management',
            },
            {
                name: 'Password',
                description: 'Password management and reset',
            },
            {
                name: 'System',
                description: 'System health and status',
            },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                    description: 'Enter your JWT access token',
                },
            },
            schemas: {
                RegisterUser: {
                    type: 'object',
                    required: ['email', 'password', 'firstName', 'lastName'],
                    properties: {
                        email: {
                            type: 'string',
                            format: 'email',
                            example: 'user@example.com',
                        },
                        password: {
                            type: 'string',
                            minLength: 8,
                            description:
                                'Must contain uppercase, lowercase, and number',
                            example: 'SecurePass123',
                        },
                        firstName: {
                            type: 'string',
                            example: 'John',
                        },
                        lastName: {
                            type: 'string',
                            example: 'Doe',
                        },
                    },
                },
                LoginUser: {
                    type: 'object',
                    required: ['email', 'password'],
                    properties: {
                        email: {
                            type: 'string',
                            format: 'email',
                            example: 'user@example.com',
                        },
                        password: {
                            type: 'string',
                            example: 'SecurePass123',
                        },
                    },
                },
                RefreshToken: {
                    type: 'object',
                    required: ['refreshToken'],
                    properties: {
                        refreshToken: {
                            type: 'string',
                            example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
                        },
                    },
                },
                UpdateProfile: {
                    type: 'object',
                    properties: {
                        firstName: {
                            type: 'string',
                            example: 'Jane',
                        },
                        lastName: {
                            type: 'string',
                            example: 'Smith',
                        },
                    },
                },
                ForgotPassword: {
                    type: 'object',
                    required: ['email'],
                    properties: {
                        email: {
                            type: 'string',
                            format: 'email',
                            example: 'user@example.com',
                        },
                    },
                },
                ResetPassword: {
                    type: 'object',
                    required: ['token', 'password'],
                    properties: {
                        token: {
                            type: 'string',
                            description: 'Password reset token from email',
                        },
                        password: {
                            type: 'string',
                            minLength: 8,
                            description:
                                'Must contain uppercase, lowercase, and number',
                            example: 'NewSecurePass123',
                        },
                    },
                },
                ChangePassword: {
                    type: 'object',
                    required: ['currentPassword', 'newPassword'],
                    properties: {
                        currentPassword: {
                            type: 'string',
                            example: 'OldPassword123',
                        },
                        newPassword: {
                            type: 'string',
                            minLength: 8,
                            description:
                                'Must contain uppercase, lowercase, and number',
                            example: 'NewSecurePass123',
                        },
                    },
                },
                User: {
                    type: 'object',
                    properties: {
                        id: {
                            type: 'string',
                            format: 'uuid',
                        },
                        email: {
                            type: 'string',
                            format: 'email',
                        },
                        firstName: {
                            type: 'string',
                        },
                        lastName: {
                            type: 'string',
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
                AuthResponse: {
                    type: 'object',
                    properties: {
                        user: {
                            $ref: '#/components/schemas/User',
                        },
                        accessToken: {
                            type: 'string',
                            description: 'JWT access token (short-lived)',
                        },
                        refreshToken: {
                            type: 'string',
                            description:
                                'Refresh token for obtaining new access tokens',
                        },
                    },
                },
                Error: {
                    type: 'object',
                    properties: {
                        error: {
                            type: 'string',
                            example: 'Error message',
                        },
                    },
                },
                ValidationError: {
                    type: 'object',
                    properties: {
                        errors: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    field: {
                                        type: 'string',
                                    },
                                    message: {
                                        type: 'string',
                                    },
                                },
                            },
                        },
                    },
                },
                Message: {
                    type: 'object',
                    properties: {
                        message: {
                            type: 'string',
                        },
                    },
                },
            },
        },
    },
    apis: ['./src/controllers/*.ts', './src/lib/base-controller.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);
