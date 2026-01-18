import swaggerJsdoc from "swagger-jsdoc";

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "User Authentication Service API",
      version: "1.0.0",
      description:
        "A comprehensive REST API for user authentication, registration, profile management, and password reset functionality.",
      contact: {
        name: "API Support",
      },
    },
    servers: [
      {
        url: "http://localhost:9000/api",
        description: "Development server",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "JWT token obtained from login endpoint",
        },
      },
      schemas: {
        RegisterUserDto: {
          type: "object",
          required: ["email", "password", "firstName", "lastName"],
          properties: {
            email: {
              type: "string",
              format: "email",
              description: "User email address (must be unique)",
              example: "user@example.com",
            },
            password: {
              type: "string",
              minLength: 8,
              description:
                "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number",
              example: "SecurePass123",
            },
            firstName: {
              type: "string",
              minLength: 1,
              maxLength: 100,
              description: "User's first name",
              example: "John",
            },
            lastName: {
              type: "string",
              minLength: 1,
              maxLength: 100,
              description: "User's last name",
              example: "Doe",
            },
          },
        },
        LoginDto: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: {
              type: "string",
              format: "email",
              description: "User email address",
              example: "user@example.com",
            },
            password: {
              type: "string",
              description: "User password",
              example: "SecurePass123",
            },
          },
        },
        RefreshTokenDto: {
          type: "object",
          required: ["refreshToken"],
          properties: {
            refreshToken: {
              type: "string",
              description: "Refresh token obtained from login endpoint",
              example:
                "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAwIiwiZW1haWwiOiJ1c2VyQGV4YW1wbGUuY29tIiwiaWF0IjoxNzA1MzI0MDAwLCJleHAiOjE3MDYxODgwMDB9.example",
            },
          },
        },
        UpdateProfileDto: {
          type: "object",
          properties: {
            firstName: {
              type: "string",
              minLength: 1,
              maxLength: 100,
              description: "User's first name (optional)",
              example: "Jane",
            },
            lastName: {
              type: "string",
              minLength: 1,
              maxLength: 100,
              description: "User's last name (optional)",
              example: "Smith",
            },
          },
        },
        RequestPasswordResetDto: {
          type: "object",
          required: ["email"],
          properties: {
            email: {
              type: "string",
              format: "email",
              description: "User email address",
              example: "user@example.com",
            },
          },
        },
        ResetPasswordDto: {
          type: "object",
          required: ["token", "newPassword"],
          properties: {
            token: {
              type: "string",
              description:
                "Password reset token obtained from password reset request",
              example:
                "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAwIiwiZW1haWwiOiJ1c2VyQGV4YW1wbGUuY29tIiwiaWF0IjoxNzA1MzI0MDAwLCJleHAiOjE3MDUzMjc2MDB9.example",
            },
            newPassword: {
              type: "string",
              minLength: 8,
              description:
                "New password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number",
              example: "NewSecurePass123",
            },
          },
        },
        PublicUserDto: {
          type: "object",
          properties: {
            id: {
              type: "string",
              format: "uuid",
              description: "Unique user identifier",
              example: "550e8400-e29b-41d4-a716-446655440000",
            },
            email: {
              type: "string",
              format: "email",
              description: "User email address",
              example: "user@example.com",
            },
            firstName: {
              type: "string",
              description: "User's first name",
              example: "John",
            },
            lastName: {
              type: "string",
              description: "User's last name",
              example: "Doe",
            },
            createdAt: {
              type: "string",
              format: "date-time",
              description: "Account creation timestamp",
              example: "2024-01-15T10:30:00.000Z",
            },
            updatedAt: {
              type: "string",
              format: "date-time",
              description: "Last update timestamp",
              example: "2024-01-15T10:30:00.000Z",
            },
          },
        },
        TokenResponseDto: {
          type: "object",
          properties: {
            accessToken: {
              type: "string",
              description: "JWT access token for API authentication",
              example:
                "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAwIiwiZW1haWwiOiJ1c2VyQGV4YW1wbGUuY29tIiwiaWF0IjoxNzA1MzI0MDAwLCJleHAiOjE3MDU0MTE2MDB9.example",
            },
            refreshToken: {
              type: "string",
              description: "JWT refresh token for obtaining new access tokens",
              example:
                "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAwIiwiZW1haWwiOiJ1c2VyQGV4YW1wbGUuY29tIiwiaWF0IjoxNzA1MzI0MDAwLCJleHAiOjE3MDYxODgwMDB9.example",
            },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            error: {
              type: "string",
              description: "Error message",
              example: "Invalid email format",
            },
          },
        },
        RateLimitErrorResponse: {
          type: "object",
          properties: {
            error: {
              type: "string",
              description: "Error message",
              example: "Too many login attempts. Please try again later.",
            },
            retryAfter: {
              type: "integer",
              description: "Number of seconds until the user can try again",
              example: 3600,
            },
          },
        },
        SuccessMessageResponse: {
          type: "object",
          properties: {
            message: {
              type: "string",
              description: "Success message",
              example:
                "If the email exists, a password reset link has been sent",
            },
          },
        },
      },
    },
    tags: [
      {
        name: "Users",
        description: "User authentication and profile management endpoints",
      },
    ],
  },
  apis: ["./src/controllers/*.ts"], // Path to the API files
};

export const swaggerSpec = swaggerJsdoc(options);
