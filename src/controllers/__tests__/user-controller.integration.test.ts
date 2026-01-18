import "reflect-metadata";
import { Container } from "inversify";
import { InversifyExpressServer } from "inversify-express-utils";
import request from "supertest";
import { json } from "body-parser";
import { Express } from "express";
import { DataSource } from "typeorm";
import * as jwt from "jsonwebtoken";
import "../user-controller";
import { UserService, UserServiceImpl } from "../../services/user";
import {
  RegisterUserDto,
  PublicUserDto,
  UpdateProfileDto,
} from "../../dto/user";
import { UserRepository, UserRepositoryImpl } from "../../repositories/user";
import {
  RefreshTokenRepository,
  RefreshTokenRepositoryImpl,
} from "../../repositories/refresh-token";
import {
  PasswordManagerService,
  PasswordManagerServiceImpl,
} from "../../services/password-manager";
import {
  RateLimitService,
  RateLimitServiceImpl,
} from "../../services/rate-limit";
import {
  LoginAttemptRepository,
  LoginAttemptRepositoryImpl,
} from "../../repositories/login-attempt";
import {
  PasswordResetTokenRepository,
  PasswordResetTokenRepositoryImpl,
} from "../../repositories/password-reset-token";
import { errorHandler } from "../../lib/middlewares/error-handler";
import {
  getTestDataSource,
  cleanDatabase,
  closeDatabase,
} from "../../__tests__/test-db-setup";
import { TYPES } from "../../common/types";

describe("UserController Integration Tests", () => {
  let app: Express.Application;
  let container: Container;
  let dataSource: DataSource;

  const validRegisterData: RegisterUserDto = {
    email: "testuser@example.com",
    password: "ValidPass123",
    firstName: "John",
    lastName: "Doe",
  };

  beforeAll(async () => {
    // Set up environment variables for tests
    process.env.JWT_SECRET = "test-secret-key-for-integration-tests";
    process.env.JWT_EXPIRES_IN = "24h";
    process.env.JWT_REFRESH_SECRET =
      "test-refresh-secret-key-for-integration-tests";
    process.env.JWT_REFRESH_EXPIRES_IN = "7d";
    process.env.RATE_LIMIT_MAX_ATTEMPTS = "5";
    process.env.RATE_LIMIT_WINDOW_MS = "900000"; // 15 minutes
    process.env.RATE_LIMIT_BLOCK_DURATION_MS = "3600000"; // 1 hour
    process.env.PASSWORD_RESET_SECRET = "test-password-reset-secret";
    process.env.PASSWORD_RESET_TOKEN_EXPIRES_IN = "1h";

    // Initialize database connection
    dataSource = await getTestDataSource();

    // Create container
    container = new Container();

    // Bind DataSource
    container.bind<DataSource>(TYPES.DB).toConstantValue(dataSource);

    // Bind PasswordManagerService
    container
      .bind<PasswordManagerService>(TYPES.PasswordManagerService)
      .to(PasswordManagerServiceImpl);

    // Bind UserRepository
    container.bind<UserRepository>(TYPES.UserRepository).to(UserRepositoryImpl);

    // Bind RefreshTokenRepository
    container
      .bind<RefreshTokenRepository>(TYPES.RefreshTokenRepository)
      .to(RefreshTokenRepositoryImpl);

    // Bind LoginAttemptRepository
    container
      .bind<LoginAttemptRepository>(TYPES.LoginAttemptRepository)
      .to(LoginAttemptRepositoryImpl);

    // Bind RateLimitService
    container
      .bind<RateLimitService>(TYPES.RateLimitService)
      .to(RateLimitServiceImpl);

    // Bind PasswordResetTokenRepository
    container
      .bind<PasswordResetTokenRepository>(TYPES.PasswordResetTokenRepository)
      .to(PasswordResetTokenRepositoryImpl);

    // Bind UserService
    container.bind<UserService>(TYPES.UserService).to(UserServiceImpl);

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
  });

  beforeEach(async () => {
    // Clean database before each test
    await cleanDatabase(dataSource);
  });

  afterAll(async () => {
    // Close database connection
    await closeDatabase(dataSource);
  });

  describe("POST /users/register", () => {
    it("should register a new user and return 201 with user data", async () => {
      const response = await request(app)
        .post("/partner-app/api/users/register")
        .send(validRegisterData)
        .expect(201);

      // Verify response structure
      expect(response.body).toHaveProperty("id");
      expect(response.body).toHaveProperty("email", validRegisterData.email);
      expect(response.body).toHaveProperty(
        "firstName",
        validRegisterData.firstName
      );
      expect(response.body).toHaveProperty(
        "lastName",
        validRegisterData.lastName
      );
      expect(response.body).toHaveProperty("createdAt");
      expect(response.body).toHaveProperty("updatedAt");
      expect(response.body).not.toHaveProperty("password");

      // Verify user exists in database
      const userRepository = container.get<UserRepository>(
        TYPES.UserRepository
      );
      const user = await userRepository.findByEmail(validRegisterData.email);
      expect(user).not.toBeNull();
      expect(user?.email).toBe(validRegisterData.email.toLowerCase());
      expect(user?.firstName).toBe(validRegisterData.firstName);
      expect(user?.lastName).toBe(validRegisterData.lastName);
    });

    describe("validation errors", () => {
      it("should return 400 for invalid email format", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/register")
          .send({
            ...validRegisterData,
            email: "invalid-email",
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("Invalid email format");
      });

      it("should return 400 for missing email", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/register")
          .send({
            ...validRegisterData,
            email: "",
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("Email is required");
      });

      it("should return 400 for missing password", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/register")
          .send({
            ...validRegisterData,
            password: "",
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("Password is required");
      });

      it("should return 400 for missing firstName", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/register")
          .send({
            ...validRegisterData,
            firstName: "",
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("First name is required");
      });

      it("should return 400 for missing lastName", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/register")
          .send({
            ...validRegisterData,
            lastName: "",
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("Last name is required");
      });

      it("should return 400 for password too short", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/register")
          .send({
            ...validRegisterData,
            password: "Short1",
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain(
          "Password must be at least 8 characters"
        );
      });

      it("should return 400 for password without uppercase", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/register")
          .send({
            ...validRegisterData,
            password: "lowercase123",
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("uppercase letter");
      });

      it("should return 400 for password without lowercase", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/register")
          .send({
            ...validRegisterData,
            password: "UPPERCASE123",
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("lowercase letter");
      });

      it("should return 400 for password without number", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/register")
          .send({
            ...validRegisterData,
            password: "NoNumberHere",
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("number");
      });

      it("should return 400 for empty request body", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/register")
          .send({})
          .expect(400);

        expect(response.body).toHaveProperty("error");
      });
    });

    describe("conflict errors", () => {
      it("should return 409 for duplicate email", async () => {
        // Register first user
        await request(app)
          .post("/partner-app/api/users/register")
          .send(validRegisterData)
          .expect(201);

        // Try to register with same email
        const response = await request(app)
          .post("/partner-app/api/users/register")
          .send(validRegisterData)
          .expect(409);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("already exists");
      });
    });

    describe("data normalization", () => {
      it("should trim and lowercase email during registration", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/register")
          .send({
            ...validRegisterData,
            email: "  TEST@EXAMPLE.COM  ",
          })
          .expect(201);

        expect(response.body.email).toBe("test@example.com");

        // Verify in database
        const userRepository = container.get<UserRepository>(
          TYPES.UserRepository
        );
        const user = await userRepository.findByEmail("test@example.com");
        expect(user).not.toBeNull();
        expect(user?.email).toBe("test@example.com");
      });

      it("should accept valid email with special characters", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/register")
          .send({
            ...validRegisterData,
            email: "user+tag@example.co.uk",
          })
          .expect(201);

        expect(response.body.email).toBe("user+tag@example.co.uk");
      });
    });
  });

  describe("POST /users/login", () => {
    beforeEach(async () => {
      // Register a user before login tests
      await request(app)
        .post("/partner-app/api/users/register")
        .send(validRegisterData);
    });

    it("should authenticate user and return 200 with access and refresh tokens", async () => {
      const loginData = {
        email: validRegisterData.email,
        password: validRegisterData.password,
      };

      const response = await request(app)
        .post("/partner-app/api/users/login")
        .send(loginData)
        .expect(200);

      // Verify response contains both tokens
      expect(response.body).toHaveProperty("accessToken");
      expect(response.body).toHaveProperty("refreshToken");
      expect(typeof response.body.accessToken).toBe("string");
      expect(typeof response.body.refreshToken).toBe("string");
      expect(response.body.accessToken.length).toBeGreaterThan(0);
      expect(response.body.refreshToken.length).toBeGreaterThan(0);

      // Verify access token is valid JWT
      const decoded = jwt.verify(
        response.body.accessToken,
        process.env.JWT_SECRET!
      ) as { userId: string; email: string };

      expect(decoded).toHaveProperty("userId");
      expect(decoded).toHaveProperty(
        "email",
        validRegisterData.email.toLowerCase()
      );

      // Verify refresh token is valid JWT
      const refreshDecoded = jwt.verify(
        response.body.refreshToken,
        process.env.JWT_REFRESH_SECRET!
      ) as { userId: string; email: string };

      expect(refreshDecoded).toHaveProperty("userId");
      expect(refreshDecoded).toHaveProperty(
        "email",
        validRegisterData.email.toLowerCase()
      );
      expect(refreshDecoded.userId).toBe(decoded.userId);
    });

    describe("validation errors", () => {
      it("should return 400 for missing email", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/login")
          .send({
            password: validRegisterData.password,
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("Email is required");
      });

      it("should return 400 for missing password", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/login")
          .send({
            email: validRegisterData.email,
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("Password is required");
      });

      it("should return 400 for invalid email format", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/login")
          .send({
            email: "invalid-email",
            password: validRegisterData.password,
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
      });
    });

    describe("authentication errors", () => {
      it("should return 401 for non-existent user", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/login")
          .send({
            email: "nonexistent@example.com",
            password: "SomePassword123",
          })
          .expect(401);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("Invalid credentials");
      });

      it("should return 401 for wrong password", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/login")
          .send({
            email: validRegisterData.email,
            password: "WrongPassword123",
          })
          .expect(401);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("Invalid credentials");
      });
    });

    describe("rate limiting", () => {
      it("should allow login attempts within rate limit", async () => {
        // Make 4 failed attempts (below limit of 5)
        for (let i = 0; i < 4; i++) {
          await request(app)
            .post("/partner-app/api/users/login")
            .send({
              email: validRegisterData.email,
              password: "WrongPassword123",
            })
            .expect(401);
        }

        // 5th attempt should still be allowed (not blocked yet)
        const response = await request(app)
          .post("/partner-app/api/users/login")
          .send({
            email: validRegisterData.email,
            password: "WrongPassword123",
          })
          .expect(401);

        expect(response.body).toHaveProperty("error");
      });

      it("should block login after max attempts exceeded", async () => {
        // Make 5 failed attempts to trigger rate limit
        for (let i = 0; i < 5; i++) {
          await request(app)
            .post("/partner-app/api/users/login")
            .send({
              email: validRegisterData.email,
              password: "WrongPassword123",
            })
            .expect(401);
        }

        // 6th attempt should be blocked
        const response = await request(app)
          .post("/partner-app/api/users/login")
          .send({
            email: validRegisterData.email,
            password: validRegisterData.password, // Even correct password should be blocked
          })
          .expect(429);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("Too many login attempts");
        expect(response.body).toHaveProperty("retryAfter");
        expect(typeof response.body.retryAfter).toBe("number");
      });

      it("should reset attempts on successful login", async () => {
        // Make 3 failed attempts
        for (let i = 0; i < 3; i++) {
          await request(app)
            .post("/partner-app/api/users/login")
            .send({
              email: validRegisterData.email,
              password: "WrongPassword123",
            })
            .expect(401);
        }

        // Successful login should reset attempts
        await request(app)
          .post("/partner-app/api/users/login")
          .send({
            email: validRegisterData.email,
            password: validRegisterData.password,
          })
          .expect(200);

        // After successful login, attempts should be reset
        // Make 5 more failed attempts - should not be blocked
        for (let i = 0; i < 5; i++) {
          await request(app)
            .post("/partner-app/api/users/login")
            .send({
              email: validRegisterData.email,
              password: "WrongPassword123",
            })
            .expect(401);
        }

        // 6th attempt after reset should trigger block
        const response = await request(app)
          .post("/partner-app/api/users/login")
          .send({
            email: validRegisterData.email,
            password: "WrongPassword123",
          })
          .expect(429);

        expect(response.body).toHaveProperty("error");
      });

      it("should rate limit per email address", async () => {
        // Register another user
        const secondUser = {
          email: "seconduser@example.com",
          password: "ValidPass123",
          firstName: "Jane",
          lastName: "Smith",
        };
        await request(app)
          .post("/partner-app/api/users/register")
          .send(secondUser)
          .expect(201);

        // Block first user
        for (let i = 0; i < 5; i++) {
          await request(app)
            .post("/partner-app/api/users/login")
            .send({
              email: validRegisterData.email,
              password: "WrongPassword123",
            })
            .expect(401);
        }

        // First user should be blocked
        await request(app)
          .post("/partner-app/api/users/login")
          .send({
            email: validRegisterData.email,
            password: validRegisterData.password,
          })
          .expect(429);

        // Second user should still be able to login
        await request(app)
          .post("/partner-app/api/users/login")
          .send({
            email: secondUser.email,
            password: secondUser.password,
          })
          .expect(200);
      });

      it("should track failed attempts for non-existent users", async () => {
        // Make 5 failed attempts with non-existent email
        for (let i = 0; i < 5; i++) {
          await request(app)
            .post("/partner-app/api/users/login")
            .send({
              email: "nonexistent@example.com",
              password: "SomePassword123",
            })
            .expect(401);
        }

        // 6th attempt should be blocked even for non-existent user
        const response = await request(app)
          .post("/partner-app/api/users/login")
          .send({
            email: "nonexistent@example.com",
            password: "SomePassword123",
          })
          .expect(429);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("Too many login attempts");
      });
    });

    describe("data normalization", () => {
      it("should trim and lowercase email during login", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/login")
          .send({
            email: "  TESTUSER@EXAMPLE.COM  ",
            password: validRegisterData.password,
          })
          .expect(200);

        expect(response.body).toHaveProperty("accessToken");
        expect(response.body).toHaveProperty("refreshToken");
      });

      it("should handle case-insensitive email matching", async () => {
        const response = await request(app)
          .post("/partner-app/api/users/login")
          .send({
            email: "TESTUSER@EXAMPLE.COM",
            password: validRegisterData.password,
          })
          .expect(200);

        expect(response.body).toHaveProperty("accessToken");
        expect(response.body).toHaveProperty("refreshToken");
      });
    });
  });

  describe("POST /users/refresh", () => {
    let refreshToken: string;
    let accessToken: string;
    let userId: string;

    beforeEach(async () => {
      // Register and login a user to get tokens
      await request(app)
        .post("/partner-app/api/users/register")
        .send(validRegisterData);

      const loginResponse = await request(app)
        .post("/partner-app/api/users/login")
        .send({
          email: validRegisterData.email,
          password: validRegisterData.password,
        })
        .expect(200);

      accessToken = loginResponse.body.accessToken;
      refreshToken = loginResponse.body.refreshToken;

      // Decode token to get userId
      const decoded = jwt.verify(accessToken, process.env.JWT_SECRET!) as {
        userId: string;
      };
      userId = decoded.userId;
    });

    it("should refresh access token with valid refresh token", async () => {
      const response = await request(app)
        .post("/partner-app/api/users/refresh")
        .send({ refreshToken })
        .expect(200);

      expect(response.body).toHaveProperty("accessToken");
      expect(response.body).toHaveProperty("refreshToken");
      expect(typeof response.body.accessToken).toBe("string");
      expect(typeof response.body.refreshToken).toBe("string");
      expect(response.body.refreshToken).toBe(refreshToken); // Same refresh token

      // Verify new access token is valid
      const decoded = jwt.verify(
        response.body.accessToken,
        process.env.JWT_SECRET!
      ) as { userId: string; email: string };

      expect(decoded.userId).toBe(userId);
    });

    it("should return 400 for missing refresh token", async () => {
      const response = await request(app)
        .post("/partner-app/api/users/refresh")
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty("error");
      expect(response.body.error).toContain("Refresh token is required");
    });

    it("should return 401 for invalid refresh token", async () => {
      const response = await request(app)
        .post("/partner-app/api/users/refresh")
        .send({ refreshToken: "invalid.token.here" })
        .expect(401);

      expect(response.body).toHaveProperty("error");
    });

    it("should return 401 for expired refresh token", async () => {
      // Create an expired refresh token
      const expiredToken = jwt.sign(
        { userId, email: validRegisterData.email.toLowerCase() },
        process.env.JWT_REFRESH_SECRET!,
        { expiresIn: "-1h" }
      );

      const response = await request(app)
        .post("/partner-app/api/users/refresh")
        .send({ refreshToken: expiredToken })
        .expect(401);

      expect(response.body).toHaveProperty("error");
      expect(response.body.error).toContain("Refresh token expired");
    });

    it("should return 401 for refresh token not in database", async () => {
      // Create a valid JWT but not stored in database
      const fakeToken = jwt.sign(
        { userId, email: validRegisterData.email.toLowerCase() },
        process.env.JWT_REFRESH_SECRET!,
        { expiresIn: "7d" }
      );

      const response = await request(app)
        .post("/partner-app/api/users/refresh")
        .send({ refreshToken: fakeToken })
        .expect(401);

      expect(response.body).toHaveProperty("error");
      expect(response.body.error).toContain("Refresh token not found");
    });

    it("should revoke old refresh token on new login", async () => {
      // Get initial refresh token
      const firstRefreshToken = refreshToken;

      // Login again (should revoke old token)
      const loginResponse = await request(app)
        .post("/partner-app/api/users/login")
        .send({
          email: validRegisterData.email,
          password: validRegisterData.password,
        })
        .expect(200);

      const newRefreshToken = loginResponse.body.refreshToken;

      // Old refresh token should no longer work
      await request(app)
        .post("/partner-app/api/users/refresh")
        .send({ refreshToken: firstRefreshToken })
        .expect(401);

      // New refresh token should work
      const response = await request(app)
        .post("/partner-app/api/users/refresh")
        .send({ refreshToken: newRefreshToken })
        .expect(200);

      expect(response.body).toHaveProperty("accessToken");
    });

    it("should allow multiple refresh requests with same refresh token", async () => {
      // First refresh
      const response1 = await request(app)
        .post("/partner-app/api/users/refresh")
        .send({ refreshToken })
        .expect(200);

      // Second refresh with same token
      const response2 = await request(app)
        .post("/partner-app/api/users/refresh")
        .send({ refreshToken })
        .expect(200);

      // Both should return valid access tokens
      expect(response1.body).toHaveProperty("accessToken");
      expect(response2.body).toHaveProperty("accessToken");

      // Verify both access tokens are valid
      const decoded1 = jwt.verify(
        response1.body.accessToken,
        process.env.JWT_SECRET!
      ) as { userId: string };
      const decoded2 = jwt.verify(
        response2.body.accessToken,
        process.env.JWT_SECRET!
      ) as { userId: string };

      expect(decoded1.userId).toBe(userId);
      expect(decoded2.userId).toBe(userId);
    });
  });

  describe("GET /users/profile", () => {
    let authToken: string;
    let registeredUser: PublicUserDto;

    beforeEach(async () => {
      // Register and login to get token
      const registerResponse = await request(app)
        .post("/partner-app/api/users/register")
        .send(validRegisterData);

      registeredUser = registerResponse.body;

      const loginResponse = await request(app)
        .post("/partner-app/api/users/login")
        .send({
          email: validRegisterData.email,
          password: validRegisterData.password,
        });

      authToken = loginResponse.body.token;
    });

    it("should return 200 with user profile when authenticated", async () => {
      const response = await request(app)
        .get("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${authToken}`)
        .expect(200);

      // Verify response structure
      expect(response.body).toHaveProperty("id", registeredUser.id);
      expect(response.body).toHaveProperty("email", registeredUser.email);
      expect(response.body).toHaveProperty(
        "firstName",
        registeredUser.firstName
      );
      expect(response.body).toHaveProperty("lastName", registeredUser.lastName);
      expect(response.body).toHaveProperty("createdAt");
      expect(response.body).toHaveProperty("updatedAt");
      expect(response.body).not.toHaveProperty("password");
    });

    describe("authentication errors", () => {
      it("should return 401 when no authorization token is provided", async () => {
        const response = await request(app)
          .get("/partner-app/api/users/profile")
          .expect(401);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toHaveProperty("message");
        expect(response.body.error.message).toContain(
          "Authorization token required"
        );
      });

      it("should return 401 when authorization header is missing Bearer prefix", async () => {
        const response = await request(app)
          .get("/partner-app/api/users/profile")
          .set("Authorization", "InvalidToken")
          .expect(401);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toHaveProperty("message");
      });

      it("should return 401 when token is invalid", async () => {
        const response = await request(app)
          .get("/partner-app/api/users/profile")
          .set("Authorization", "Bearer invalid-token-string")
          .expect(401);

        expect(response.body).toHaveProperty("error");
      });

      it("should return 401 when token is expired", async () => {
        const expiredToken = jwt.sign(
          { userId: registeredUser.id, email: registeredUser.email },
          process.env.JWT_SECRET!,
          { expiresIn: "-1h" }
        );

        const response = await request(app)
          .get("/partner-app/api/users/profile")
          .set("Authorization", `Bearer ${expiredToken}`)
          .expect(401);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toHaveProperty("message");
        expect(response.body.error.message).toContain("expired");
      });

      it("should return 401 when token is signed with wrong secret", async () => {
        const wrongSecretToken = jwt.sign(
          { userId: registeredUser.id, email: registeredUser.email },
          "wrong-secret-key"
        );

        const response = await request(app)
          .get("/partner-app/api/users/profile")
          .set("Authorization", `Bearer ${wrongSecretToken}`)
          .expect(401);

        expect(response.body).toHaveProperty("error");
      });

      it("should return 401 when token payload is missing userId", async () => {
        const invalidToken = jwt.sign(
          { email: registeredUser.email },
          process.env.JWT_SECRET!,
          { expiresIn: "24h" }
        );

        const response = await request(app)
          .get("/partner-app/api/users/profile")
          .set("Authorization", `Bearer ${invalidToken}`)
          .expect(401);

        expect(response.body).toHaveProperty("error");
      });

      it("should return 401 when token payload is missing email", async () => {
        const invalidToken = jwt.sign(
          { userId: registeredUser.id },
          process.env.JWT_SECRET!,
          { expiresIn: "24h" }
        );

        const response = await request(app)
          .get("/partner-app/api/users/profile")
          .set("Authorization", `Bearer ${invalidToken}`)
          .expect(401);

        expect(response.body).toHaveProperty("error");
      });

      it("should return 401 for malformed token string", async () => {
        const response = await request(app)
          .get("/partner-app/api/users/profile")
          .set("Authorization", "Bearer not.a.valid.jwt.token")
          .expect(401);

        expect(response.body).toHaveProperty("error");
      });
    });
  });

  describe("PUT /users/profile", () => {
    let authToken: string;
    let registeredUser: PublicUserDto;

    beforeEach(async () => {
      // Register and login to get token
      const registerResponse = await request(app)
        .post("/partner-app/api/users/register")
        .send(validRegisterData);

      registeredUser = registerResponse.body;

      const loginResponse = await request(app)
        .post("/partner-app/api/users/login")
        .send({
          email: validRegisterData.email,
          password: validRegisterData.password,
        });

      authToken = loginResponse.body.token;
    });

    it("should update profile and return 200 with updated data", async () => {
      const updateData: UpdateProfileDto = {
        firstName: "UpdatedFirstName",
        lastName: "UpdatedLastName",
      };

      const response = await request(app)
        .put("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${authToken}`)
        .send(updateData)
        .expect(200);

      // Verify response contains updated data
      expect(response.body).toHaveProperty("id", registeredUser.id);
      expect(response.body).toHaveProperty("email", registeredUser.email);
      expect(response.body).toHaveProperty("firstName", updateData.firstName);
      expect(response.body).toHaveProperty("lastName", updateData.lastName);
      expect(response.body).not.toHaveProperty("password");

      // Verify changes are persisted by fetching profile again
      const getProfileResponse = await request(app)
        .get("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${authToken}`)
        .expect(200);

      expect(getProfileResponse.body.firstName).toBe(updateData.firstName);
      expect(getProfileResponse.body.lastName).toBe(updateData.lastName);
      expect(getProfileResponse.body.email).toBe(registeredUser.email);
    });

    it("should update only firstName when only firstName is provided", async () => {
      const updateData: UpdateProfileDto = {
        firstName: "NewFirstName",
      };

      const response = await request(app)
        .put("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${authToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body.firstName).toBe(updateData.firstName);
      expect(response.body.lastName).toBe(registeredUser.lastName);

      // Verify persistence
      const getProfileResponse = await request(app)
        .get("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${authToken}`)
        .expect(200);

      expect(getProfileResponse.body.firstName).toBe(updateData.firstName);
      expect(getProfileResponse.body.lastName).toBe(registeredUser.lastName);
    });

    it("should update only lastName when only lastName is provided", async () => {
      const updateData: UpdateProfileDto = {
        lastName: "NewLastName",
      };

      const response = await request(app)
        .put("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${authToken}`)
        .send(updateData)
        .expect(200);

      expect(response.body.firstName).toBe(registeredUser.firstName);
      expect(response.body.lastName).toBe(updateData.lastName);

      // Verify persistence
      const getProfileResponse = await request(app)
        .get("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${authToken}`)
        .expect(200);

      expect(getProfileResponse.body.firstName).toBe(registeredUser.firstName);
      expect(getProfileResponse.body.lastName).toBe(updateData.lastName);
    });

    describe("authentication errors", () => {
      it("should return 401 when no authorization token is provided", async () => {
        const response = await request(app)
          .put("/partner-app/api/users/profile")
          .send({ firstName: "Updated" })
          .expect(401);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toHaveProperty("message");
      });

      it("should return 401 when token is invalid", async () => {
        const response = await request(app)
          .put("/partner-app/api/users/profile")
          .set("Authorization", "Bearer invalid-token")
          .send({ firstName: "Updated" })
          .expect(401);

        expect(response.body).toHaveProperty("error");
      });
    });

    describe("validation errors", () => {
      it("should return 400 for empty update body", async () => {
        const response = await request(app)
          .put("/partner-app/api/users/profile")
          .set("Authorization", `Bearer ${authToken}`)
          .send({})
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("At least one field");
      });

      it("should return 400 when both firstName and lastName are empty strings", async () => {
        const response = await request(app)
          .put("/partner-app/api/users/profile")
          .set("Authorization", `Bearer ${authToken}`)
          .send({
            firstName: "",
            lastName: "",
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("At least one field");
      });

      it("should return 400 when both firstName and lastName are whitespace only", async () => {
        const response = await request(app)
          .put("/partner-app/api/users/profile")
          .set("Authorization", `Bearer ${authToken}`)
          .send({
            firstName: "   ",
            lastName: "   ",
          })
          .expect(400);

        expect(response.body).toHaveProperty("error");
        expect(response.body.error).toContain("At least one field");
      });
    });

    describe("data handling", () => {
      it("should handle update with special characters", async () => {
        const updateData: UpdateProfileDto = {
          firstName: "O'Brien-Smith",
          lastName: "José-María",
        };

        const response = await request(app)
          .put("/partner-app/api/users/profile")
          .set("Authorization", `Bearer ${authToken}`)
          .send(updateData)
          .expect(200);

        expect(response.body.firstName).toBe(updateData.firstName);
        expect(response.body.lastName).toBe(updateData.lastName);

        // Verify persistence
        const getProfileResponse = await request(app)
          .get("/partner-app/api/users/profile")
          .set("Authorization", `Bearer ${authToken}`)
          .expect(200);

        expect(getProfileResponse.body.firstName).toBe(updateData.firstName);
        expect(getProfileResponse.body.lastName).toBe(updateData.lastName);
      });

      it("should handle update with unicode characters", async () => {
        const updateData: UpdateProfileDto = {
          firstName: "张",
          lastName: "三",
        };

        const response = await request(app)
          .put("/partner-app/api/users/profile")
          .set("Authorization", `Bearer ${authToken}`)
          .send(updateData)
          .expect(200);

        expect(response.body.firstName).toBe(updateData.firstName);
        expect(response.body.lastName).toBe(updateData.lastName);

        // Verify persistence
        const getProfileResponse = await request(app)
          .get("/partner-app/api/users/profile")
          .set("Authorization", `Bearer ${authToken}`)
          .expect(200);

        expect(getProfileResponse.body.firstName).toBe(updateData.firstName);
        expect(getProfileResponse.body.lastName).toBe(updateData.lastName);
      });

      it("should trim whitespace from firstName and lastName", async () => {
        const updateData: UpdateProfileDto = {
          firstName: "  TrimmedFirstName  ",
          lastName: "  TrimmedLastName  ",
        };

        const response = await request(app)
          .put("/partner-app/api/users/profile")
          .set("Authorization", `Bearer ${authToken}`)
          .send(updateData)
          .expect(200);

        expect(response.body.firstName).toBe("TrimmedFirstName");
        expect(response.body.lastName).toBe("TrimmedLastName");

        // Verify persistence
        const getProfileResponse = await request(app)
          .get("/partner-app/api/users/profile")
          .set("Authorization", `Bearer ${authToken}`)
          .expect(200);

        expect(getProfileResponse.body.firstName).toBe("TrimmedFirstName");
        expect(getProfileResponse.body.lastName).toBe("TrimmedLastName");
      });
    });
  });

  describe("POST /users/password-reset/request", () => {
    it("should return success for valid email (even if user doesn't exist)", async () => {
      const response = await request(app)
        .post("/partner-app/api/users/password-reset/request")
        .send({ email: "nonexistent@example.com" })
        .expect(200);

      expect(response.body.message).toContain("password reset link");
    });

    it("should return success and create token for existing user", async () => {
      // Register a user first
      await request(app)
        .post("/partner-app/api/users/register")
        .send(validRegisterData)
        .expect(201);

      const response = await request(app)
        .post("/partner-app/api/users/password-reset/request")
        .send({ email: validRegisterData.email })
        .expect(200);

      expect(response.body.message).toContain("password reset link");
    });

    it("should return 400 for invalid email format", async () => {
      const response = await request(app)
        .post("/partner-app/api/users/password-reset/request")
        .send({ email: "invalid-email" })
        .expect(400);

      expect(response.body.error).toBe("Invalid email format");
    });

    it("should return 400 for missing email", async () => {
      const response = await request(app)
        .post("/partner-app/api/users/password-reset/request")
        .send({})
        .expect(400);

      expect(response.body.error).toBe("Email is required");
    });

    it("should normalize email (trim and lowercase)", async () => {
      // Register a user first
      await request(app)
        .post("/partner-app/api/users/register")
        .send(validRegisterData)
        .expect(201);

      // Request reset with uppercase email
      await request(app)
        .post("/partner-app/api/users/password-reset/request")
        .send({ email: "  TESTUSER@EXAMPLE.COM  " })
        .expect(200);
    });
  });

  describe("POST /users/password-reset/reset", () => {
    let resetToken: string;
    let userEmail: string;

    beforeEach(async () => {
      // Register a user
      await request(app)
        .post("/partner-app/api/users/register")
        .send(validRegisterData)
        .expect(201);

      userEmail = validRegisterData.email;

      // Request password reset to get a token
      const userService = container.get<UserService>(TYPES.UserService);
      await userService.requestPasswordReset(userEmail);

      // Get the token from database (for testing purposes)
      const passwordResetTokenRepository =
        container.get<PasswordResetTokenRepository>(
          TYPES.PasswordResetTokenRepository
        );
      const userRepository = container.get<UserRepository>(
        TYPES.UserRepository
      );
      const user = await userRepository.findByEmail(userEmail);
      const storedToken = await passwordResetTokenRepository.findByUserId(
        user!.id
      );

      // We need to generate the actual JWT token that matches the hash
      // In a real scenario, this would be sent via email
      // For testing, we'll generate it here
      const resetSecret = process.env.PASSWORD_RESET_SECRET!;
      resetToken = jwt.sign(
        { userId: user!.id, email: user!.email },
        resetSecret,
        { expiresIn: "1h" }
      );
    });

    it("should successfully reset password with valid token", async () => {
      const newPassword = "NewPassword123";

      const response = await request(app)
        .post("/partner-app/api/users/password-reset/reset")
        .send({
          token: resetToken,
          newPassword: newPassword,
        })
        .expect(200);

      expect(response.body.message).toContain("Password has been reset");

      // Verify user can login with new password
      const loginResponse = await request(app)
        .post("/partner-app/api/users/login")
        .send({
          email: userEmail,
          password: newPassword,
        })
        .expect(200);

      expect(loginResponse.body).toHaveProperty("accessToken");
      expect(loginResponse.body).toHaveProperty("refreshToken");
    });

    it("should return 400 for invalid password", async () => {
      const response = await request(app)
        .post("/partner-app/api/users/password-reset/reset")
        .send({
          token: resetToken,
          newPassword: "weak",
        })
        .expect(400);

      expect(response.body.error).toContain("Password must be at least");
    });

    it("should return 401 for invalid token", async () => {
      const response = await request(app)
        .post("/partner-app/api/users/password-reset/reset")
        .send({
          token: "invalid-token",
          newPassword: "NewPassword123",
        })
        .expect(401);

      expect(response.body.error).toBe("Invalid reset token");
    });

    it("should return 401 for expired token", async () => {
      // Generate an expired token
      const resetSecret = process.env.PASSWORD_RESET_SECRET!;
      const userRepository = container.get<UserRepository>(
        TYPES.UserRepository
      );
      const user = await userRepository.findByEmail(userEmail);
      const expiredToken = jwt.sign(
        { userId: user!.id, email: user!.email },
        resetSecret,
        { expiresIn: "-1h" } // Expired
      );

      const response = await request(app)
        .post("/partner-app/api/users/password-reset/reset")
        .send({
          token: expiredToken,
          newPassword: "NewPassword123",
        })
        .expect(401);

      expect(response.body.error).toBe("Reset token expired");
    });

    it("should return 401 when token is already used", async () => {
      const newPassword = "NewPassword123";

      // Use the token once
      await request(app)
        .post("/partner-app/api/users/password-reset/reset")
        .send({
          token: resetToken,
          newPassword: newPassword,
        })
        .expect(200);

      // Try to use it again
      const response = await request(app)
        .post("/partner-app/api/users/password-reset/reset")
        .send({
          token: resetToken,
          newPassword: "AnotherPassword123",
        })
        .expect(401);

      expect(response.body.error).toBe("Reset token has already been used");
    });

    it("should return 400 for missing token", async () => {
      const response = await request(app)
        .post("/partner-app/api/users/password-reset/reset")
        .send({
          newPassword: "NewPassword123",
        })
        .expect(400);

      expect(response.body.error).toBe("Reset token is required");
    });

    it("should return 400 for missing password", async () => {
      const response = await request(app)
        .post("/partner-app/api/users/password-reset/reset")
        .send({
          token: resetToken,
        })
        .expect(400);

      expect(response.body.error).toBe("New password is required");
    });

    it("should invalidate old tokens when new reset is requested", async () => {
      // Request a new reset (this should invalidate the old token)
      await request(app)
        .post("/partner-app/api/users/password-reset/request")
        .send({ email: userEmail })
        .expect(200);

      // Old token should no longer work
      const response = await request(app)
        .post("/partner-app/api/users/password-reset/reset")
        .send({
          token: resetToken,
          newPassword: "NewPassword123",
        })
        .expect(401);

      expect(response.body.error).toBe("Reset token not found");
    });
  });

  describe("integration edge cases", () => {
    it("should handle concurrent user registrations with same email", async () => {
      const email = `concurrent${Date.now()}@example.com`;
      const registerData: RegisterUserDto = {
        email,
        password: "ValidPass123",
        firstName: "John",
        lastName: "Doe",
      };

      // Attempt concurrent registrations
      const promises = [
        request(app).post("/partner-app/api/users/register").send(registerData),
        request(app).post("/partner-app/api/users/register").send(registerData),
        request(app).post("/partner-app/api/users/register").send(registerData),
      ];

      const results = await Promise.allSettled(promises);

      // One should succeed, others should fail with 409
      const successCount = results.filter(
        (r) => r.status === "fulfilled" && r.value.status === 201
      ).length;
      const conflictCount = results.filter(
        (r) => r.status === "fulfilled" && r.value.status === 409
      ).length;

      expect(successCount).toBe(1);
      expect(conflictCount).toBeGreaterThan(0);
    });

    it("should handle rapid login attempts (rate limiting)", async () => {
      const email = `ratelimit${Date.now()}@example.com`;
      const password = "ValidPass123";

      // Register user first
      await request(app)
        .post("/partner-app/api/users/register")
        .send({
          email,
          password,
          firstName: "John",
          lastName: "Doe",
        })
        .expect(201);

      // Make multiple failed login attempts rapidly
      const failedAttempts = Array.from({ length: 6 }, () =>
        request(app).post("/partner-app/api/users/login").send({
          email,
          password: "wrongpassword",
        })
      );

      const results = await Promise.allSettled(failedAttempts);

      // Last attempt should be rate limited
      const lastResult = results[results.length - 1];
      if (lastResult.status === "fulfilled") {
        expect(lastResult.value.status).toBe(429);
        expect(lastResult.value.body).toHaveProperty("error");
      }
    });

    it("should handle token expiry scenarios", async () => {
      const email = `tokenexpiry${Date.now()}@example.com`;
      const password = "ValidPass123";

      // Register and login
      await request(app)
        .post("/partner-app/api/users/register")
        .send({
          email,
          password,
          firstName: "John",
          lastName: "Doe",
        })
        .expect(201);

      const loginResponse = await request(app)
        .post("/partner-app/api/users/login")
        .send({ email, password })
        .expect(200);

      const { accessToken, refreshToken } = loginResponse.body;

      // Access token should work initially
      await request(app)
        .get("/partner-app/api/users/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .expect(200);

      // Refresh token should work
      const refreshResponse = await request(app)
        .post("/partner-app/api/users/refresh")
        .send({ refreshToken })
        .expect(200);

      expect(refreshResponse.body).toHaveProperty("accessToken");
      expect(refreshResponse.body).toHaveProperty("refreshToken");
    });

    it("should handle password reset flow edge cases", async () => {
      const email = `resetflow${Date.now()}@example.com`;
      const password = "ValidPass123";

      // Register user
      await request(app)
        .post("/partner-app/api/users/register")
        .send({
          email,
          password,
          firstName: "John",
          lastName: "Doe",
        })
        .expect(201);

      // Request password reset
      await request(app)
        .post("/partner-app/api/users/password-reset/request")
        .send({ email })
        .expect(200);

      // Request again (should invalidate first token)
      await request(app)
        .post("/partner-app/api/users/password-reset/request")
        .send({ email })
        .expect(200);

      // Login to verify password still works
      await request(app)
        .post("/partner-app/api/users/login")
        .send({ email, password })
        .expect(200);
    });

    it("should handle database constraint violations", async () => {
      const email = `constraint${Date.now()}@example.com`;

      // Register user
      await request(app)
        .post("/partner-app/api/users/register")
        .send({
          email,
          password: "ValidPass123",
          firstName: "John",
          lastName: "Doe",
        })
        .expect(201);

      // Try to register again with same email (should fail)
      const response = await request(app)
        .post("/partner-app/api/users/register")
        .send({
          email,
          password: "ValidPass123",
          firstName: "Jane",
          lastName: "Smith",
        })
        .expect(409);

      expect(response.body.error).toHaveProperty("message");
      expect(response.body.error.message).toContain("already exists");
    });

    it("should handle refresh token scenarios", async () => {
      const email = `refreshtoken${Date.now()}@example.com`;
      const password = "ValidPass123";

      // Register and login
      await request(app)
        .post("/partner-app/api/users/register")
        .send({
          email,
          password,
          firstName: "John",
          lastName: "Doe",
        })
        .expect(201);

      const loginResponse = await request(app)
        .post("/partner-app/api/users/login")
        .send({ email, password })
        .expect(200);

      const { refreshToken } = loginResponse.body;

      // Refresh multiple times (should work)
      for (let i = 0; i < 3; i++) {
        const refreshResponse = await request(app)
          .post("/partner-app/api/users/refresh")
          .send({ refreshToken })
          .expect(200);

        expect(refreshResponse.body).toHaveProperty("accessToken");
        expect(refreshResponse.body.refreshToken).toBe(refreshToken);
      }
    });

    it("should handle very long input strings", async () => {
      const longString = "a".repeat(1000);
      const response = await request(app)
        .post("/partner-app/api/users/register")
        .send({
          email: `${longString}@example.com`,
          password: "ValidPass123",
          firstName: longString,
          lastName: longString,
        })
        .expect(400);

      expect(response.body).toHaveProperty("error");
    });
  });
});
