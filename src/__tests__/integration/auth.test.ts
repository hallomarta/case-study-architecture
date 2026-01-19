import express from "express";
import request from "supertest";
import { DataSource } from "typeorm";
import { InversifyExpressServer } from "inversify-express-utils";
import { errorMiddleware } from "../../middleware";
import { Logger, TYPES } from "../../lib";
import { User, RefreshToken } from "../../entities";
import { diContainer } from "../../../inversify.config";
import {
  UserRepository,
  UserRepositoryImpl,
  RefreshTokenRepository,
  RefreshTokenRepositoryImpl,
} from "../../repositories";
import "../../controllers/user-controller";

describe("Authentication Integration Tests", () => {
  let app: express.Application;
  let dataSource: DataSource;

  beforeAll(async () => {
    dataSource = new DataSource({
      type: "postgres",
      host: process.env.DATABASE_HOST || "localhost",
      port: parseInt(process.env.DATABASE_PORT || "5432", 10),
      username: process.env.DATABASE_USER || "postgres",
      password: process.env.DATABASE_PASSWORD || "your_password",
      database: process.env.DATABASE_NAME || "case_study_db",
      synchronize: true,
      dropSchema: true,
      entities: [User, RefreshToken],
    });

    await dataSource.initialize();

    // Rebind DataSource if already bound, otherwise bind it
    if (diContainer.isBound(DataSource)) {
      diContainer.rebind<DataSource>(DataSource).toConstantValue(dataSource);
    } else {
      diContainer.bind<DataSource>(DataSource).toConstantValue(dataSource);
    }

    // Rebind repositories so they use the new DataSource
    diContainer
      .rebind<UserRepository>(TYPES.UserRepository)
      .to(UserRepositoryImpl);
    diContainer
      .rebind<RefreshTokenRepository>(TYPES.RefreshTokenRepository)
      .to(RefreshTokenRepositoryImpl);

    const logger = diContainer.get<Logger>(TYPES.Logger);

    const server = new InversifyExpressServer(diContainer);

    server.setConfig((app) => {
      app.use(express.json());
      app.use(express.urlencoded({ extended: true }));
    });

    server.setErrorConfig((app) => {
      app.use(errorMiddleware(logger));
    });

    app = server.build();
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  beforeEach(async () => {
    // Use delete instead of clear to handle foreign key constraints
    await dataSource.getRepository(RefreshToken).delete({});
    await dataSource.getRepository(User).delete({});
  });

  describe("POST /users/register", () => {
    it("should register a new user successfully", async () => {
      const response = await request(app).post("/users/register").send({
        email: "test@example.com",
        password: "Password123!",
        firstName: "Mock",
        lastName: "User",
      });

      expect(response.status).toBe(201);
      expect(response.body.status).toBe("success");
      expect(response.body.data).toHaveProperty("user");
      expect(response.body.data).toHaveProperty("accessToken");
      expect(response.body.data).toHaveProperty("refreshToken");
      expect(response.body.data.user.email).toBe("test@example.com");
      expect(response.body.data.user).not.toHaveProperty("password");
    });

    it("should return 409 if email already exists", async () => {
      await request(app).post("/users/register").send({
        email: "test@example.com",
        password: "Password123!",
        firstName: "Mock",
        lastName: "User",
      });

      const response = await request(app).post("/users/register").send({
        email: "test@example.com",
        password: "Password456!",
        firstName: "MockU",
        lastName: "UserU",
      });

      expect(response.status).toBe(409);
      expect(response.body.status).toBe("error");
      expect(response.body.message).toContain("already registered");
    });

    it("should return 400 for invalid email format", async () => {
      const response = await request(app).post("/users/register").send({
        email: "invalid-email",
        password: "Password123!",
        firstName: "Mock",
        lastName: "User",
      });

      expect(response.status).toBe(400);
      expect(response.body.status).toBe("error");
    });

    it("should return 400 for weak password", async () => {
      const response = await request(app).post("/users/register").send({
        email: "test@example.com",
        password: "weak",
        firstName: "Mock",
        lastName: "User",
      });

      expect(response.status).toBe(400);
      expect(response.body.status).toBe("error");
    });

    it("should return 400 for missing required fields", async () => {
      const response = await request(app).post("/users/register").send({
        email: "test@example.com",
      });

      expect(response.status).toBe(400);
      expect(response.body.status).toBe("error");
    });
  });

  describe("POST /users/login", () => {
    beforeEach(async () => {
      await request(app).post("/users/register").send({
        email: "test@example.com",
        password: "Password123!",
        firstName: "Mock",
        lastName: "User",
      });
    });

    it("should login successfully with valid credentials", async () => {
      const response = await request(app).post("/users/login").send({
        email: "test@example.com",
        password: "Password123!",
      });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("success");
      expect(response.body.data).toHaveProperty("user");
      expect(response.body.data).toHaveProperty("accessToken");
      expect(response.body.data).toHaveProperty("refreshToken");
    });

    it("should return 401 for invalid email", async () => {
      const response = await request(app).post("/users/login").send({
        email: "wrong@example.com",
        password: "Password123!",
      });

      expect(response.status).toBe(401);
      expect(response.body.status).toBe("error");
      expect(response.body.message).toContain("Invalid credentials");
    });

    it("should return 401 for invalid password", async () => {
      const response = await request(app).post("/users/login").send({
        email: "test@example.com",
        password: "WrongPassword123!",
      });

      expect(response.status).toBe(401);
      expect(response.body.status).toBe("error");
      expect(response.body.message).toContain("Invalid credentials");
    });

    it("should return 400 for missing credentials", async () => {
      const response = await request(app).post("/users/login").send({});

      expect(response.status).toBe(400);
      expect(response.body.status).toBe("error");
    });
  });

  describe("POST /users/refresh", () => {
    let refreshToken: string;

    beforeEach(async () => {
      const response = await request(app).post("/users/register").send({
        email: "test@example.com",
        password: "Password123!",
        firstName: "Mock",
        lastName: "User",
      });
      refreshToken = response.body.data.refreshToken;
    });

    it("should refresh tokens successfully", async () => {
      const response = await request(app).post("/users/refresh").send({
        refreshToken,
      });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("success");
      expect(response.body.data).toHaveProperty("accessToken");
      expect(response.body.data).toHaveProperty("refreshToken");
      expect(response.body.data.refreshToken).not.toBe(refreshToken);
    });

    it("should return 401 for invalid refresh token", async () => {
      const response = await request(app).post("/users/refresh").send({
        refreshToken: "invalid_token",
      });

      expect(response.status).toBe(401);
      expect(response.body.status).toBe("error");
    });

    it("should return 401 when using refresh token twice", async () => {
      await request(app).post("/users/refresh").send({ refreshToken });

      const response = await request(app).post("/users/refresh").send({
        refreshToken,
      });

      expect(response.status).toBe(401);
      expect(response.body.status).toBe("error");
    });
  });

  describe("GET /users/profile", () => {
    let accessToken: string;

    beforeEach(async () => {
      const response = await request(app).post("/users/register").send({
        email: "test@example.com",
        password: "Password123!",
        firstName: "Mock",
        lastName: "User",
      });
      accessToken = response.body.data.accessToken;
    });

    it("should get user profile successfully", async () => {
      const response = await request(app)
        .get("/users/profile")
        .set("Authorization", `Bearer ${accessToken}`);

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("success");
      expect(response.body.data.email).toBe("test@example.com");
      expect(response.body.data.firstName).toBe("Mock");
      expect(response.body.data.lastName).toBe("User");
      expect(response.body.data).not.toHaveProperty("password");
    });

    it("should return 401 without authorization header", async () => {
      const response = await request(app).get("/users/profile");

      expect(response.status).toBe(401);
      expect(response.body.status).toBe("error");
    });

    it("should return 401 with invalid token", async () => {
      const response = await request(app)
        .get("/users/profile")
        .set("Authorization", "Bearer invalid_token");

      expect(response.status).toBe(401);
      expect(response.body.status).toBe("error");
    });
  });

  describe("PUT /users/profile", () => {
    let accessToken: string;

    beforeEach(async () => {
      const response = await request(app).post("/users/register").send({
        email: "test@example.com",
        password: "Password123!",
        firstName: "Mock",
        lastName: "User",
      });
      console.log(response.body);
      accessToken = response.body.data.accessToken;
    });

    it("should update user profile successfully", async () => {
      const response = await request(app)
        .put("/users/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          firstName: "MockU",
          lastName: "UserU",
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("success");
      expect(response.body.data.firstName).toBe("MockU");
      expect(response.body.data.lastName).toBe("UserU");
    });

    it("should update only firstName", async () => {
      const response = await request(app)
        .put("/users/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          firstName: "MockU",
        });

      expect(response.status).toBe(200);
      expect(response.body.data.firstName).toBe("MockU");
      expect(response.body.data.lastName).toBe("User");
    });

    it("should return 401 without authorization", async () => {
      const response = await request(app).put("/users/profile").send({
        firstName: "MockU",
      });

      expect(response.status).toBe(401);
      expect(response.body.status).toBe("error");
    });

    it("should return 400 for invalid data", async () => {
      const response = await request(app)
        .put("/users/profile")
        .set("Authorization", `Bearer ${accessToken}`)
        .send({
          firstName: "",
        });

      expect(response.status).toBe(400);
      expect(response.body.status).toBe("error");
    });
  });

  describe("POST /users/logout", () => {
    let refreshToken: string;

    beforeEach(async () => {
      const response = await request(app).post("/users/register").send({
        email: "test@example.com",
        password: "Password123!",
        firstName: "Mock",
        lastName: "User",
      });
      refreshToken = response.body.data.refreshToken;
    });

    it("should logout successfully", async () => {
      const response = await request(app).post("/users/logout").send({
        refreshToken,
      });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("success");
      expect(response.body.message).toContain("Logged out successfully");
    });

    it("should not be able to use refresh token after logout", async () => {
      await request(app).post("/users/logout").send({ refreshToken });

      const response = await request(app).post("/users/refresh").send({
        refreshToken,
      });

      expect(response.status).toBe(401);
    });
  });
});
