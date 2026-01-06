import dotenv from "dotenv";
import jwt from "jsonwebtoken";

import { UserService, IUserService } from "../user-service";
import { UserRepository } from "../../repositories/user-repository";
import { PasswordManagerService } from "../password-manager-service";
import { BadRequestError } from "../../lib";
import { RefreshTokenRepository } from "../../repositories";

jest.mock("jsonwebtoken", () => ({
  sign: jest.fn(() => "fake-jwt-token"),
}));

dotenv.config();

describe("UserService", () => {
  let userService: IUserService;
  let userRepo: jest.Mocked<UserRepository>;
  let passwordManager: jest.Mocked<PasswordManagerService>;
  let refreshTokenRepo: jest.Mocked<RefreshTokenRepository>;

  beforeEach(() => {
    userRepo = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    } as any;

    passwordManager = {
      toHash: jest.fn(),
      compare: jest.fn(),
    } as any;

    refreshTokenRepo = {
      createToken: jest.fn(),
      findByToken: jest.fn(),
      deleteById: jest.fn(),
      deleteByToken: jest.fn(),
    } as any;

    userService = new UserService(userRepo, refreshTokenRepo, passwordManager);
  });

  describe("register", () => {
    it("should create a new user", async () => {
      userRepo.findByEmail.mockResolvedValue(null);
      passwordManager.toHash.mockResolvedValue("hashed-password");
      userRepo.create.mockResolvedValue({
        id: "1",
        email: "test@example.com",
        password: "hashed-password",
        firstName: "Test",
        lastName: "User",
        createdAt: new Date(),
        updatedAt: new Date(),
        refreshTokens: [],
      });

      const result = await userService.register({
        email: "test@example.com",
        password: "Password123",
        firstName: "Test",
        lastName: "User",
      });

      expect(userRepo.findByEmail).toHaveBeenCalledWith("test@example.com");
      expect(passwordManager.toHash).toHaveBeenCalledWith("Password123");
      expect(userRepo.create).toHaveBeenCalled();
      expect(result.email).toBe("test@example.com");
      expect(result.password).toBeUndefined();
    });

    it("should throw if email already exists", async () => {
      userRepo.findByEmail.mockResolvedValue({ id: "1" } as any);
      await expect(
        userService.register({
          email: "test@example.com",
          password: "Password123",
          firstName: "Test",
          lastName: "User",
        })
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe("authenticate", () => {
    it("should return accessToken and refreshToken if credentials are correct", async () => {
      userRepo.findByEmail.mockResolvedValue({
        id: "1",
        password: "hashed-password",
      } as any);
      passwordManager.compare.mockResolvedValue(true);
      // Mock refreshTokenRepo.createToken to return a refresh token object
      refreshTokenRepo.createToken.mockResolvedValue({
        id: "userid",
        userId: "1",
        token: "fake-jwt-token",
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      } as any);

      const result = await userService.authenticate(
        "test@example.com",
        "Password123"
      );

      expect(result.accessToken).toBe("fake-jwt-token");
      expect(result.refreshToken).toBe("fake-jwt-token");
      expect(jwt.sign).toHaveBeenCalledWith(
        { userId: "1" },
        process.env.JWT_SECRET!,
        {
          expiresIn: process.env.JWT_EXPIRES_IN,
        }
      );

      expect(refreshTokenRepo.createToken).toHaveBeenCalledWith(
        "1",
        expect.any(String),
        expect.any(Date)
      );
    });

    it("should throw if email is not found", async () => {
      userRepo.findByEmail.mockResolvedValue(null);
      await expect(
        userService.authenticate("missing@example.com", "pass")
      ).rejects.toThrow(BadRequestError);
    });

    it("should throw if password is invalid", async () => {
      userRepo.findByEmail.mockResolvedValue({
        id: "1",
        password: "hashed",
      } as any);
      passwordManager.compare.mockResolvedValue(false);

      await expect(
        userService.authenticate("test@example.com", "wrong")
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe("getProfile", () => {
    it("should return user DTO", async () => {
      const user = {
        id: "1",
        email: "test@example.com",
        firstName: "Test",
        lastName: "User",
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any;

      userRepo.findById.mockResolvedValue(user);

      const result = await userService.getProfile("1");
      expect(result.email).toBe("test@example.com");
      expect(result.password).toBeUndefined();
    });

    it("should throw if user not found", async () => {
      userRepo.findById.mockResolvedValue(null);
      await expect(userService.getProfile("1")).rejects.toThrow(
        BadRequestError
      );
    });
  });

  describe("updateProfile", () => {
    it("should update firstName and lastName", async () => {
      const updatedUser = {
        id: "1",
        email: "test@example.com",
        firstName: "Updated",
        lastName: "Name",
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any;

      userRepo.update.mockResolvedValue(updatedUser);

      const result = await userService.updateProfile("1", {
        firstName: "Updated",
        lastName: "Name",
      });

      expect(userRepo.update).toHaveBeenCalledWith("1", {
        firstName: "Updated",
        lastName: "Name",
      });
      expect(result.firstName).toBe("Updated");
      expect(result.lastName).toBe("Name");
    });

    it("should throw if user not found", async () => {
      userRepo.update.mockResolvedValue(null);
      await expect(
        userService.updateProfile("1", { firstName: "Nope" })
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe("token management", () => {
    describe("generateTokens", () => {
      it("should generate access and refresh tokens and save refresh token", async () => {
        const result = await userService.generateTokens("1");

        expect(result.accessToken).toBe("fake-jwt-token");
        expect(result.refreshToken).toBe("fake-jwt-token");

        expect(refreshTokenRepo.createToken).toHaveBeenCalledWith(
          "1",
          "fake-jwt-token",
          expect.any(Date)
        );
      });
    });

    describe("refreshTokens", () => {
      it("should rotate refresh token and generate new tokens", async () => {
        // Mock existing stored token
        refreshTokenRepo.findByToken.mockResolvedValue({
          id: "userid",
          user: { id: "1" },
          token: "old-token",
        } as any);

        const spyGenerate = jest.spyOn(userService, "generateTokens");
        spyGenerate.mockResolvedValue({
          accessToken: "new-access",
          refreshToken: "new-refresh",
        } as any);

        const result = await userService.refreshTokens("old-token");

        expect(refreshTokenRepo.findByToken).toHaveBeenCalledWith("old-token");
        expect(refreshTokenRepo.deleteById).toHaveBeenCalledWith("userid");
        expect(spyGenerate).toHaveBeenCalledWith("1");
        expect(result).toEqual({
          accessToken: "new-access",
          refreshToken: "new-refresh",
        });
      });

      it("should throw if refresh token is invalid", async () => {
        refreshTokenRepo.findByToken.mockResolvedValue(null);
        await expect(
          userService.refreshTokens("invalid-token")
        ).rejects.toThrow("Invalid refresh token");
      });
    });

    describe("revokeRefreshToken", () => {
      it("should delete the refresh token", async () => {
        await userService.revokeRefreshToken("some-token");
        expect(refreshTokenRepo.deleteByToken).toHaveBeenCalledWith(
          "some-token"
        );
      });
    });
  });
});
