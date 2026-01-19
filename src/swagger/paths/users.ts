export const userPaths = {
    '/users/register': {
        post: {
            summary: 'Register a new user',
            description: 'Create a new user account. No authentication required.',
            tags: ['Authentication'],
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
                    description: 'User registered successfully',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/User',
                            },
                        },
                    },
                },
                '400': {
                    description: 'Validation error',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/ValidationError',
                            },
                        },
                    },
                },
                '409': {
                    description: 'User already exists',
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
            summary: 'Login user',
            description: 'Authenticate with email and password to receive JWT access token and refresh token.',
            tags: ['Authentication'],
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
                    description: 'Login successful',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/LoginResponse',
                            },
                        },
                    },
                },
                '400': {
                    description: 'Validation error',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/ValidationError',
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
    '/users/refresh': {
        post: {
            summary: 'Refresh access token',
            description: 'Use refresh token to obtain a new access token. Refresh tokens are long-lived (7 days) and can be revoked.',
            tags: ['Authentication'],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            $ref: '#/components/schemas/RefreshTokenRequest',
                        },
                    },
                },
            },
            responses: {
                '200': {
                    description: 'Access token refreshed successfully',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/RefreshTokenResponse',
                            },
                        },
                    },
                },
                '400': {
                    description: 'Validation error',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/ValidationError',
                            },
                        },
                    },
                },
                '401': {
                    description: 'Invalid or expired refresh token',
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
    '/users/logout': {
        post: {
            summary: 'Logout user',
            description: 'Revoke refresh token to logout. Note: Active access tokens remain valid until expiry (max 15 minutes).',
            tags: ['Authentication'],
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            $ref: '#/components/schemas/LogoutRequest',
                        },
                    },
                },
            },
            responses: {
                '200': {
                    description: 'Logged out successfully',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/SuccessMessage',
                            },
                        },
                    },
                },
                '400': {
                    description: 'Validation error',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/ValidationError',
                            },
                        },
                    },
                },
            },
        },
    },
    '/users/logout-all': {
        post: {
            summary: 'Logout from all devices',
            description: '**Requires authentication.** Revoke all refresh tokens for the current user. Useful for security purposes (e.g., password change, suspicious activity). Note: Active access tokens remain valid until expiry (max 15 minutes).',
            tags: ['User'],
            security: [
                {
                    bearerAuth: [],
                },
            ],
            responses: {
                '200': {
                    description: 'Logged out from all devices successfully',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/SuccessMessage',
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
    '/users/profile': {
        get: {
            summary: 'Get user profile',
            description: '**Requires authentication.** Retrieve the authenticated user\'s profile information.',
            tags: ['User'],
            security: [
                {
                    bearerAuth: [],
                },
            ],
            responses: {
                '200': {
                    description: 'User profile',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/User',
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
        put: {
            summary: 'Update user profile',
            description: '**Requires authentication.** Update the authenticated user\'s first name and/or last name.',
            tags: ['User'],
            security: [
                {
                    bearerAuth: [],
                },
            ],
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
                    description: 'Profile updated',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/User',
                            },
                        },
                    },
                },
                '400': {
                    description: 'Validation error',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/ValidationError',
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
};
