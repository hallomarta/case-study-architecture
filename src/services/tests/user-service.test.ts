import { UserService, IUserService } from "../user-service";
import { UserRepository } from "../../repositories/user-repository";
import { PasswordManagerService } from "../password-manager-service";
import { BadRequestError } from "../../lib";
import jwt from "jsonwebtoken";

jest.mock("jsonwebtoken", () => ({
  sign: jest.fn(() => "fake-jwt-token"),
}));

describe("UserService", () => {
  let userService: IUserService;
  let userRepo: jest.Mocked<UserRepository>;
  let passwordManager: jest.Mocked<PasswordManagerService>;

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

    userService = new UserService(userRepo, passwordManager);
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
    it("should return a JWT if credentials are correct", async () => {
      userRepo.findByEmail.mockResolvedValue({
        id: "1",
        password: "hashed-password",
      } as any);
      passwordManager.compare.mockResolvedValue(true);

      const result = await userService.authenticate(
        "test@example.com",
        "Password123"
      );

      expect(result.token).toBe("fake-jwt-token");
      expect(jwt.sign).toHaveBeenCalledWith(
        { userId: "1" },
        process.env.JWT_SECRET!,
        {
          expiresIn: process.env.JWT_EXPIRES_IN,
        }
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
});
