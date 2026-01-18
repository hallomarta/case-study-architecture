import "reflect-metadata";
import { Container } from "inversify";
import { InversifyExpressServer } from "inversify-express-utils";
import request from "supertest";
import * as jwt from "jsonwebtoken";
import { json } from "body-parser";
import { Express } from "express";
import { DataSource } from "typeorm";
import "../user-controller";
import { errorHandler } from "../../lib/middlewares/error-handler";
import { UserService } from "../../services/user";
import {
  RegisterUserDto,
  PublicUserDto,
  UpdateProfileDto,
} from "../../dto/user";
import {
  ValidationError,
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} from "../../common/errors";
import { RateLimitService } from "../../services/rate-limit";
import { TYPES } from "../../common/types";

// Mock the inversify config to use the test container
jest.mock("../../../inversify.config", () => {
  const mockContainer = {
    get: jest.fn(),
  };
  return {
    diContainer: mockContainer,
  };
});

describe("UserController", () => {
  let app: Express.Application;
  let container: Container;
  let mockUserService: jest.Mocked<UserService>;

  const mockPublicUser: PublicUserDto = {
    id: "123e4567-e89b-12d3-a456-426614174000",
    email: "test@example.com",
    firstName: "John",
    lastName: "Doe",
    createdAt: new Date("2024-01-01"),
    updatedAt: new Date("2024-01-01"),
  };

  const validRegisterData: RegisterUserDto = {
    email: "newuser@example.com",
    password: "ValidPass123",
    firstName: "Jane",
    lastName: "Smith",
  };

  beforeEach(() => {
    // Create container
    container = new Container();

    // Create mock service
    mockUserService = {
      register: jest.fn(),
      authenticate: jest.fn(),
      refreshToken: jest.fn(),
      getProfile: jest.fn(),
      updateProfile: jest.fn(),
      requestPasswordReset: jest.fn(),
      resetPassword: jest.fn(),
    };

    // Create mock rate limit service
    const mockRateLimitService: jest.Mocked<RateLimitService> = {
      checkRateLimit: jest.fn().mockResolvedValue(undefined),
      recordFailedAttempt: jest.fn().mockResolvedValue(undefined),
      recordSuccessfulAttempt: jest.fn().mockResolvedValue(undefined),
    };

    // Create mock DataSource for BaseController
    const mockDataSource = {
      isInitialized: true,
      query: jest.fn().mockResolvedValue([{ "?column?": 1 }]),
    } as unknown as DataSource;

    // Bind mock services
    container.bind<DataSource>(TYPES.DB).toConstantValue(mockDataSource);
    container
      .bind<UserService>(TYPES.UserService)
      .toConstantValue(mockUserService);
    container
      .bind<RateLimitService>(TYPES.RateLimitService)
      .toConstantValue(mockRateLimitService);

    // Mock the global diContainer to use our test container
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { diContainer } = require("../../../inversify.config");
    diContainer.get = jest.fn((serviceIdentifier: symbol) => {
      return container.get(serviceIdentifier);
    });

    // Create server
    const server = new InversifyExpressServer(container, null, {
      rootPath: "/partner-app/api",
    });
    server.setConfig((app) => {
      app.use(json());
    });

    server.setErrorConfig((app) => {
      app.use(errorHandler);
    });

    app = server.build();

    // Set JWT secret for tests
    process.env.JWT_SECRET = "test-secret-key";
    process.env.JWT_EXPIRES_IN = "24h";
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("POST /users/register", () => {
    it("should register a new user and return 201 with user data", async () => {
      mockUserService.register.mockResolvedValue(mockPublicUser);

      const response = await request(app)
        .post("/partner-app/api/users/register")
        .send(validRegisterData)
        .expect(201);

      // Dates are serialized as strings in JSON responses
      expect(response.body).toEqual({
        ...mockPublicUser,
        createdAt: mockPublicUser.createdAt.toISOString(),
        updatedAt: mockPublicUser.updatedAt.toISOString(),
      });
      expect(response.body).not.toHaveProperty("password");
      expect(mockUserService.register).toHaveBeenCalledWith(validRegisterData);
    });

    it("should return 400 for validation errors", async () => {
      const errorMessage = "Email is required";
      mockUserService.register.mockRejectedValue(
        new ValidationError(errorMessage)
      );

      const response = await request(app)
        .post("/partner-app/api/users/register")
        .send(validRegisterData)
        .expect(400);

      expect(response.body).toEqual({
        error: { message: errorMessage, code: "ValidationError" },
      });
    });

    it("should return 409 for conflict errors (duplicate email)", async () => {
      const errorMessage = "User with email test@example.com already exists";
      mockUserService.register.mockRejectedValue(
        new ConflictError(errorMessage)
      );

      const response = await request(app)
        .post("/partner-app/api/users/register")
        .send(validRegisterData)
        .expect(409);

      expect(response.body).toEqual({
        error: { message: errorMessage, code: "ConflictError" },
      });
    });

    it("should return 500 for unexpected errors", async () => {
      mockUserService.register.mockRejectedValue(new Error("Unexpected error"));

      const response = await request(app)
        .post("/partner-app/api/users/register")
        .send(validRegisterData)
        .expect(500);

      expect(response.body).toEqual({
        error: {
          message: "Internal server error",
          code: "InternalServerError",
        },
      });
    });

    it("should handle missing request body", async () => {
      // Validation middleware will catch this before service is called
      const response = await request(app)
        .post("/partner-app/api/users/register")
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty("error");
      expect(mockUserService.register).not.toHaveBeenCalled();
    });

    it("should handle very long input strings (boundary testing)", async () => {
      const longString = "a".repeat(1000);
      const longEmail = longString + "@example.com";
      const longData = {
        email: longEmail,
        password: "ValidPass123",
        firstName: longString,
        lastName: longString,
      };

      // Should be caught by validation middleware
      const response = await request(app)
        .post("/partner-app/api/users/register")
        .send(longData)
        .expect(400);

      expect(response.body).toHaveProperty("error");
      expect(mockUserService.register).not.toHaveBeenCalled();
    });

    it("should handle invalid data types in request body", async () => {
      const invalidData = {
        email: 123, // Should be string
        password: true, // Should be string
        firstName: null,
        lastName: undefined,
      };

      const response = await request(app)
        .post("/partner-app/api/users/register")
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty("error");
      expect(mockUserService.register).not.toHaveBeenCalled();
    });
  });

  describe("POST /users/login", () => {
    const loginData = {
      email: "test@example.com",
      password: "ValidPass123",
    };

    it("should authenticate user and return 200 with access and refresh tokens", async () => {
      const tokens = {
        accessToken: "mock-access-token",
        refreshToken: "mock-refresh-token",
      };
      mockUserService.authenticate.mockResolvedValue(tokens);

      const response = await request(app)
        .post("/partner-app/api/users/login")
        .send(loginData)
        .expect(200);

      expect(response.body).toEqual(tokens);
      expect(mockUserService.authenticate).toHaveBeenCalledWith(
        loginData.email,
        loginData.password
      );
    });

    it("should return 400 for validation errors", async () => {
      const errorMessage = "Email is required";
      mockUserService.authenticate.mockRejectedValue(
        new ValidationError(errorMessage)
      );

      const response = await request(app)
        .post("/partner-app/api/users/login")
        .send(loginData)
        .expect(400);

      expect(response.body).toEqual({
        error: { message: errorMessage, code: "ValidationError" },
      });
    });

    it("should return 401 for invalid credentials", async () => {
      const errorMessage = "Invalid credentials";
      mockUserService.authenticate.mockRejectedValue(
        new UnauthorizedError(errorMessage)
      );

      const response = await request(app)
        .post("/partner-app/api/users/login")
        .send(loginData)
        .expect(401);

      expect(response.body).toEqual({
        error: { message: errorMessage, code: "UnauthorizedError" },
      });
    });

    it("should return 500 for unexpected errors", async () => {
      mockUserService.authenticate.mockRejectedValue(
        new Error("Unexpected error")
      );

      const response = await request(app)
        .post("/partner-app/api/users/login")
        .send(loginData)
        .expect(500);

      expect(response.body).toEqual({
        error: {
          message: "Internal server error",
          code: "InternalServerError",
        },
      });
    });

    it("should handle missing email or password", async () => {
      // Validation middleware will catch this before service is called
      const response = await request(app)
        .post("/partner-app/api/users/login")
        .send({ email: "test@example.com" })
        .expect(400);

      expect(response.body).toHaveProperty("error");
      expect(mockUserService.authenticate).not.toHaveBeenCalled();
    });
  });

  describe("POST /users/refresh", () => {
    const refreshData = {
      refreshToken: "valid-refresh-token",
    };

    it("should refresh tokens and return 200 with new access and refresh tokens", async () => {
      const tokens = {
        accessToken: "new-access-token",
        refreshToken: "same-refresh-token",
      };
      mockUserService.refreshToken.mockResolvedValue(tokens);

      const response = await request(app)
        .post("/partner-app/api/users/refresh")
        .send(refreshData)
        .expect(200);

      expect(response.body).toEqual(tokens);
      expect(mockUserService.refreshToken).toHaveBeenCalledWith(
        refreshData.refreshToken
      );
    });

    it("should return 400 for validation errors", async () => {
      const errorMessage = "Refresh token is required";
      mockUserService.refreshToken.mockRejectedValue(
        new ValidationError(errorMessage)
      );

      const response = await request(app)
        .post("/partner-app/api/users/refresh")
        .send(refreshData)
        .expect(400);

      expect(response.body).toEqual({
        error: { message: errorMessage, code: "ValidationError" },
      });
    });

    it("should return 401 for invalid or expired refresh token", async () => {
      const errorMessage = "Refresh token expired";
      mockUserService.refreshToken.mockRejectedValue(
        new UnauthorizedError(errorMessage)
      );

      const response = await request(app)
        .post("/partner-app/api/users/refresh")
        .send(refreshData)
        .expect(401);

      expect(response.body).toEqual({
        error: { message: errorMessage, code: "UnauthorizedError" },
      });
    });

    it("should return 500 for unexpected errors", async () => {
      mockUserService.refreshToken.mockRejectedValue(
        new Error("Unexpected error")
      );

      const response = await request(app)
        .post("/partner-app/api/users/refresh")
        .send(refreshData)
        .expect(500);

      expect(response.body).toEqual({
        error: {
          message: "Internal server error",
          code: "InternalServerError",
        },
      });
    });

    it("should handle missing refresh token", async () => {
      // Validation middleware will catch this before service is called
      const response = await request(app)
        .post("/partner-app/api/users/refresh")
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty("error");
      expect(mockUserService.refreshToken).not.toHaveBeenCalled();
    });

    it("should handle malformed request body", async () => {
      const response = await request(app)
        .post("/partner-app/api/users/refresh")
        .send("not-json")
        .expect(400);

      expect(response.body).toHaveProperty("error");
    });
  });

  describe("GET /users/profile", () => {
    const generateToken = (userId: string, email: string): string => {
      return jwt.sign({ userId, email }, process.env.JWT_SECRET!, {
        expiresIn: "24h",
      });
    };

    it("should return 200 with user profile when authenticated", async () => {
      const token = generateToken(mockPublicUser.id, mockPublicUser.email);
      mockUserService.getProfile.mockResolvedValue(mockPublicUser);

      const response = await request(app)
        .get("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${token}`)
        .expect(200);

      // Dates are serialized as strings in JSON responses
      expect(response.body).toEqual({
        ...mockPublicUser,
        createdAt: mockPublicUser.createdAt.toISOString(),
        updatedAt: mockPublicUser.updatedAt.toISOString(),
      });
      expect(response.body).not.toHaveProperty("password");
      expect(mockUserService.getProfile).toHaveBeenCalledWith(
        mockPublicUser.id
      );
    });

    it("should return 401 when no authorization header is provided", async () => {
      const response = await request(app)
        .get("/partner-app/api/users/profile")
        .expect(401);

      expect(response.body).toEqual({
        error: {
          message: "Authorization token required",
          code: "UnauthorizedError",
        },
      });
      expect(mockUserService.getProfile).not.toHaveBeenCalled();
    });

    it("should return 401 when authorization header is missing Bearer prefix", async () => {
      const response = await request(app)
        .get("/partner-app/api/users/profile")
        .set("Authorization", "InvalidToken")
        .expect(401);

      expect(response.body).toEqual({
        error: {
          message: "Authorization token required",
          code: "UnauthorizedError",
        },
      });
    });

    it("should return 401 when token is invalid", async () => {
      const response = await request(app)
        .get("/partner-app/api/users/profile")
        .set("Authorization", "Bearer invalid-token")
        .expect(401);

      expect(response.body).toHaveProperty("error");
      expect(mockUserService.getProfile).not.toHaveBeenCalled();
    });

    it("should return 401 when token is expired", async () => {
      const expiredToken = jwt.sign(
        { userId: mockPublicUser.id, email: mockPublicUser.email },
        process.env.JWT_SECRET!,
        { expiresIn: "-1h" }
      );

      const response = await request(app)
        .get("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${expiredToken}`)
        .expect(401);

      expect(response.body).toEqual({
        error: {
          message: "Token expired",
          code: "UnauthorizedError",
        },
      });
    });

    it("should return 400 for validation errors", async () => {
      const token = generateToken(mockPublicUser.id, mockPublicUser.email);
      const errorMessage = "User ID is required";
      mockUserService.getProfile.mockRejectedValue(
        new ValidationError(errorMessage)
      );

      const response = await request(app)
        .get("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${token}`)
        .expect(400);

      expect(response.body).toEqual({
        error: { message: errorMessage, code: "ValidationError" },
      });
    });

    it("should return 404 when user is not found", async () => {
      const token = generateToken(mockPublicUser.id, mockPublicUser.email);
      const errorMessage = "User with id 123 not found";
      mockUserService.getProfile.mockRejectedValue(
        new NotFoundError(errorMessage)
      );

      const response = await request(app)
        .get("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${token}`)
        .expect(404);

      expect(response.body).toEqual({
        error: { message: errorMessage, code: "NotFoundError" },
      });
    });

    it("should return 500 when JWT_SECRET is not set", async () => {
      const originalSecret = process.env.JWT_SECRET;
      // Generate token before deleting secret
      const token = generateToken(mockPublicUser.id, mockPublicUser.email);
      delete process.env.JWT_SECRET;

      // The auth middleware will fail when trying to verify the token
      const response = await request(app)
        .get("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${token}`)
        .expect(500);

      expect(response.body).toHaveProperty("error");

      // Restore secret
      if (originalSecret) {
        process.env.JWT_SECRET = originalSecret;
      }
    });

    it("should handle very long userId in token", async () => {
      const longUserId = "a".repeat(500);
      const token = generateToken(longUserId, mockPublicUser.email);
      mockUserService.getProfile.mockResolvedValue(mockPublicUser);

      const response = await request(app)
        .get("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${token}`)
        .expect(200);

      expect(response.body).toBeDefined();
    });
  });

  describe("PUT /users/profile", () => {
    const generateToken = (userId: string, email: string): string => {
      return jwt.sign({ userId, email }, process.env.JWT_SECRET!, {
        expiresIn: "24h",
      });
    };

    const updateData: UpdateProfileDto = {
      firstName: "Updated",
      lastName: "Name",
    };

    const updatedUser: PublicUserDto = {
      ...mockPublicUser,
      firstName: "Updated",
      lastName: "Name",
      updatedAt: new Date("2024-01-02"),
    };

    it("should update user profile and return 200 with updated data", async () => {
      const token = generateToken(mockPublicUser.id, mockPublicUser.email);
      mockUserService.updateProfile.mockResolvedValue(updatedUser);

      const response = await request(app)
        .put("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${token}`)
        .send(updateData)
        .expect(200);

      // Dates are serialized as strings in JSON responses
      expect(response.body).toEqual({
        ...updatedUser,
        createdAt: updatedUser.createdAt.toISOString(),
        updatedAt: updatedUser.updatedAt.toISOString(),
      });
      expect(response.body).not.toHaveProperty("password");
      expect(mockUserService.updateProfile).toHaveBeenCalledWith(
        mockPublicUser.id,
        updateData
      );
    });

    it("should update only firstName when provided", async () => {
      const token = generateToken(mockPublicUser.id, mockPublicUser.email);
      const partialUpdate: UpdateProfileDto = { firstName: "NewFirst" };
      const partialUpdatedUser: PublicUserDto = {
        ...mockPublicUser,
        firstName: "NewFirst",
      };
      mockUserService.updateProfile.mockResolvedValue(partialUpdatedUser);

      const response = await request(app)
        .put("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${token}`)
        .send(partialUpdate)
        .expect(200);

      expect(response.body.firstName).toBe("NewFirst");
      expect(mockUserService.updateProfile).toHaveBeenCalledWith(
        mockPublicUser.id,
        partialUpdate
      );
    });

    it("should update only lastName when provided", async () => {
      const token = generateToken(mockPublicUser.id, mockPublicUser.email);
      const partialUpdate: UpdateProfileDto = { lastName: "NewLast" };
      const partialUpdatedUser: PublicUserDto = {
        ...mockPublicUser,
        lastName: "NewLast",
      };
      mockUserService.updateProfile.mockResolvedValue(partialUpdatedUser);

      const response = await request(app)
        .put("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${token}`)
        .send(partialUpdate)
        .expect(200);

      expect(response.body.lastName).toBe("NewLast");
    });

    it("should return 401 when no authorization header is provided", async () => {
      const response = await request(app)
        .put("/partner-app/api/users/profile")
        .send(updateData)
        .expect(401);

      expect(response.body).toEqual({
        error: {
          message: "Authorization token required",
          code: "UnauthorizedError",
        },
      });
      expect(mockUserService.updateProfile).not.toHaveBeenCalled();
    });

    it("should return 401 when token is invalid", async () => {
      const response = await request(app)
        .put("/partner-app/api/users/profile")
        .set("Authorization", "Bearer invalid-token")
        .send(updateData)
        .expect(401);

      expect(response.body).toHaveProperty("error");
      expect(mockUserService.updateProfile).not.toHaveBeenCalled();
    });

    it("should return 400 for validation errors", async () => {
      const token = generateToken(mockPublicUser.id, mockPublicUser.email);
      const errorMessage =
        "At least one field (firstName or lastName) must be provided";
      mockUserService.updateProfile.mockRejectedValue(
        new ValidationError(errorMessage)
      );

      const response = await request(app)
        .put("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${token}`)
        .send({})
        .expect(400);

      expect(response.body).toEqual({
        error: { message: errorMessage, code: "ValidationError" },
      });
    });

    it("should return 404 when user is not found", async () => {
      const token = generateToken(mockPublicUser.id, mockPublicUser.email);
      const errorMessage = "User with id 123 not found";
      mockUserService.updateProfile.mockRejectedValue(
        new NotFoundError(errorMessage)
      );

      const response = await request(app)
        .put("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${token}`)
        .send(updateData)
        .expect(404);

      expect(response.body).toEqual({
        error: { message: errorMessage, code: "NotFoundError" },
      });
    });

    it("should return 500 for unexpected errors", async () => {
      const token = generateToken(mockPublicUser.id, mockPublicUser.email);
      mockUserService.updateProfile.mockRejectedValue(
        new Error("Unexpected error")
      );

      const response = await request(app)
        .put("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${token}`)
        .send(updateData)
        .expect(500);

      expect(response.body).toEqual({
        error: {
          message: "Internal server error",
          code: "InternalServerError",
        },
      });
    });

    it("should handle very long firstName and lastName", async () => {
      const token = generateToken(mockPublicUser.id, mockPublicUser.email);
      const longString = "a".repeat(200);
      const longUpdateData: UpdateProfileDto = {
        firstName: longString,
        lastName: longString,
      };

      // Should be caught by validation middleware
      const response = await request(app)
        .put("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${token}`)
        .send(longUpdateData)
        .expect(400);

      expect(response.body).toHaveProperty("error");
    });

    it("should handle invalid data types in update request", async () => {
      const token = generateToken(mockPublicUser.id, mockPublicUser.email);
      const invalidData = {
        firstName: 123, // Should be string
        lastName: true, // Should be string
      };

      const response = await request(app)
        .put("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${token}`)
        .send(invalidData)
        .expect(400);

      expect(response.body).toHaveProperty("error");
    });
  });
});
