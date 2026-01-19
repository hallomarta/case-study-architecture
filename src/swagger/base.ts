export const swaggerBase = {
    openapi: '3.0.0',
    info: {
        title: 'User Authentication Service API',
        version: '1.0.0',
        description: 'REST API for user authentication with JWT tokens',
        contact: {
            name: 'API Support',
        },
    },
    servers: [
        {
            url: 'http://localhost:9000/partner-app/api',
            description: 'Development server',
        },
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Enter JWT access token (not refresh token). Get token from /users/login endpoint.'
            },
        },
    },
};
