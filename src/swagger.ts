/**
 * OpenAPI 3.0 specification for the User Authentication Service.
 */
export const swaggerDocument = {
    openapi: '3.0.3',
    info: {
        title: 'User Authentication Service API',
        description:
            'A fully functional user authentication service with registration, login, profile management, and JWT-based auth.',
        version: '1.0.0',
        contact: {
            name: 'API Support',
        },
    },
    servers: [
        {
            url: 'http://localhost:9002/api',
            description: 'Local development server',
        },
    ],
    paths: {
        '/health-check': {
            get: {
                tags: ['Health'],
                summary: 'Service health check',
                responses: {
                    '200': {
                        description: 'Service is up and running',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        message: {
                                            type: 'string',
                                            example:
                                                'Service is up and running',
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/users/register': {
            post: {
                tags: ['Authentication'],
                summary: 'Register a new user',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/RegisterRequest',
                            },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'User successfully registered',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/UserProfile',
                                },
                            },
                        },
                    },
                    '400': {
                        description: 'Validation error',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/Error',
                                },
                            },
                        },
                    },
                    '409': {
                        description: 'User with this email already exists',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/Error',
                                },
                            },
                        },
                    },
                },
            },
        },
        '/users/login': {
            post: {
                tags: ['Authentication'],
                summary: 'Authenticate and get JWT token',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/LoginRequest',
                            },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Successfully authenticated',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/LoginResponse',
                                },
                            },
                        },
                    },
                    '401': {
                        description: 'Invalid credentials',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/Error',
                                },
                            },
                        },
                    },
                },
            },
        },
        '/users/profile': {
            get: {
                tags: ['User Profile'],
                summary: 'Get current user profile',
                security: [{ bearerAuth: [] }],
                responses: {
                    '200': {
                        description: 'User profile',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/UserProfileFull',
                                },
                            },
                        },
                    },
                    '401': {
                        description: 'Unauthorized',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/Error',
                                },
                            },
                        },
                    },
                    '404': {
                        description: 'User not found',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/Error',
                                },
                            },
                        },
                    },
                },
            },
            put: {
                tags: ['User Profile'],
                summary: 'Update current user profile',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/UpdateProfileRequest',
                            },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Profile successfully updated',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/UserProfile',
                                },
                            },
                        },
                    },
                    '400': {
                        description: 'Validation error',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/Error',
                                },
                            },
                        },
                    },
                    '401': {
                        description: 'Unauthorized',
                        content: {
                            'application/json': {
                                schema: {
                                    $ref: '#/components/schemas/Error',
                                },
                            },
                        },
                    },
                },
            },
        },
    },
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
            },
        },
        schemas: {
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
                        minLength: 8,
                        example: 'SecurePass1',
                        description:
                            'Min 8 chars, at least 1 uppercase, 1 lowercase, 1 number',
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
                        example: 'SecurePass1',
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
                        type: 'string',
                        example: '24h',
                    },
                },
            },
            UserProfile: {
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
                },
            },
            UserProfileFull: {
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
            UpdateProfileRequest: {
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
            Error: {
                type: 'object',
                properties: {
                    error: {
                        type: 'string',
                    },
                },
            },
        },
    },
};
