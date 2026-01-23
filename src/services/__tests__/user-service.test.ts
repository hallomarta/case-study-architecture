import { UserService } from "../user-service";
import { UserRepository } from "../../repositories";
import { PasswordManagerService } from "../password-manager-service";
import { User } from "../../entities/user";

describe("UserService", () => {
  let userService: UserService;
  let mockRepo: jest.Mocked<UserRepository>;
  let mockPasswordManager: jest.Mocked<PasswordManagerService>;

  const mockUser: User = {
    id: "uuid-123",
    email: "test@marta.com",
    password: "hashed_password",
    firstName: "John",
    lastName: "Doe",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    mockRepo = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    } as unknown as jest.Mocked<UserRepository>;

    mockPasswordManager = {
      toHash: jest.fn(),
      compare: jest.fn(),
    } as unknown as jest.Mocked<PasswordManagerService>;

    userService = new UserService(mockRepo, mockPasswordManager);
  });

  describe("register", () => {
    it("should successfully register a new user", async () => {
      const dto = {
        email: "new@marta.com",
        password: "Password123",
        firstName: "A",
        lastName: "B",
      };
      mockRepo.findByEmail.mockResolvedValue(null);
      mockPasswordManager.toHash.mockResolvedValue("hashed_pw");
      mockRepo.create.mockResolvedValue({ ...mockUser, email: dto.email });

      const result = await userService.register(dto);

      expect(mockPasswordManager.toHash).toHaveBeenCalledWith(dto.password);
      expect(mockRepo.create).toHaveBeenCalled();
      expect(result.email).toBe(dto.email);
    });

    it("should throw an error if the email is already taken", async () => {
      mockRepo.findByEmail.mockResolvedValue(mockUser);

      await expect(
        userService.register({
          email: "test@marta.com",
          password: "Password123",
          firstName: "John",
          lastName: "Doe",
        })
      ).rejects.toThrow("Email already in use");
    });
  });

  describe("authenticate", () => {
    it("should return a token on valid credentials", async () => {
      mockRepo.findByEmail.mockResolvedValue(mockUser);
      mockPasswordManager.compare.mockResolvedValue(true);

      const result = await userService.authenticate(
        "test@marta.com",
        "Password123"
      );

      expect(result).toHaveProperty("token");
      expect(result.user.email).toBe(mockUser.email);
    });

    it("should throw for invalid password", async () => {
      mockRepo.findByEmail.mockResolvedValue(mockUser);
      mockPasswordManager.compare.mockResolvedValue(false);

      await expect(
        userService.authenticate("test@marta.com", "wrong")
      ).rejects.toThrow("Invalid credentials");
    });
  });

  describe("getProfile", () => {
    it("should return user profile by id", async () => {
      mockRepo.findById.mockResolvedValue(mockUser);
      const result = await userService.getProfile("uuid-123");
      expect(result).toEqual(mockUser);
    });
  });

  describe("updateProfile", () => {
    it("should successfully update user details", async () => {
      const userId = "user-123";
      const updateData = { firstName: "Jane", lastName: "Doe" };

      mockRepo.update.mockResolvedValue(undefined);

      await userService.updateProfile(userId, updateData);

      expect(mockRepo.update).toHaveBeenCalledWith(userId, updateData);
    });

    it("should throw an error if authentication fails due to wrong password", async () => {
      mockRepo.findByEmail.mockResolvedValue(mockUser);
      mockPasswordManager.compare.mockResolvedValue(false);

      await expect(
        userService.authenticate("test@marta.com", "wrong-pass")
      ).rejects.toThrow("Invalid credentials");
    });
  });

  describe("authenticate - edge cases", () => {
    it('should throw "Invalid credentials" if user is not found', async () => {
      mockRepo.findByEmail.mockResolvedValue(null);

      await expect(
        userService.authenticate("missing@test.com", "any")
      ).rejects.toThrow("Invalid credentials");
    });
  });
});
