import { UserService, UserServiceImpl } from "../user-service";
import {
  UserRepository,
  UserRepositoryImpl,
} from "../../repositories/user-repository";
import {
  RefreshTokenRepository,
  RefreshTokenRepositoryImpl,
} from "../../repositories/refresh-token-repository";
import { PasswordManagerService } from "../password-manager-service";
import { JwtService } from "../jwt-service";
import { Logger } from "../../lib/logger";
import {
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} from "../../lib/errors";
import { User } from "../../entities/user";
import { RefreshToken } from "../../entities/refresh-token";

jest.mock("../../repositories/user-repository");
jest.mock("../../repositories/refresh-token-repository");
jest.mock("../password-manager-service");
jest.mock("../jwt-service");
jest.mock("../../lib/logger");

describe("UserService", () => {
  let userService: UserService;
  let userRepository: jest.Mocked<UserRepository>;
  let refreshTokenRepository: jest.Mocked<RefreshTokenRepository>;
  let passwordManager: jest.Mocked<PasswordManagerService>;
  let jwtService: jest.Mocked<JwtService>;
  let logger: jest.Mocked<Logger>;

  const mockUser = {
    id: "123qwe-asd456",
    email: "test@example.com",
    password: "hashedPass",
    firstName: "Mock",
    lastName: "User",
    createdAt: new Date(),
    updatedAt: new Date(),
    toJSON: function () {
      const { password, ...user } = this;
      return user;
    },
  } as User;

  beforeEach(() => {
    userRepository = new UserRepositoryImpl(
      null as any,
    ) as jest.Mocked<UserRepositoryImpl>;
    refreshTokenRepository = new RefreshTokenRepositoryImpl(
      null as any,
    ) as jest.Mocked<RefreshTokenRepositoryImpl>;
    passwordManager = {
      toHash: jest.fn(),
      compare: jest.fn(),
    } as jest.Mocked<PasswordManagerService>;
    logger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    } as unknown as jest.Mocked<Logger>;
    jwtService = {
      generateTokenPair: jest.fn(),
      getRefreshTokenExpirationDate: jest.fn(),
      verifyRefreshToken: jest.fn(),
      generateAccessToken: jest.fn(),
      generateRefreshToken: jest.fn(),
      verifyAccessToken: jest.fn(),
    } as unknown as jest.Mocked<JwtService>;

    userService = new UserServiceImpl(
      userRepository,
      refreshTokenRepository,
      passwordManager,
      jwtService,
      logger,
    );

    jest.clearAllMocks();
  });

  describe("register", () => {
    const registerDto = {
      email: "test@example.com",
      password: "Password123",
      firstName: "Mock",
      lastName: "User",
    };

    it("should register a new user successfully", async () => {
      userRepository.findByEmail.mockResolvedValue(null);
      passwordManager.toHash.mockResolvedValue("hashedPassword");
      userRepository.create.mockResolvedValue(mockUser);
      jwtService.generateTokenPair.mockReturnValue({
        accessToken: "access_token",
        refreshToken: "refresh_token",
      });
      jwtService.getRefreshTokenExpirationDate.mockReturnValue(new Date());
      refreshTokenRepository.create.mockResolvedValue({} as RefreshToken);

      const result = await userService.register(registerDto);

      expect(result).toHaveProperty("user");
      expect(result).toHaveProperty("accessToken");
      expect(result).toHaveProperty("refreshToken");
      expect(result.user.email).toBe(registerDto.email);
      expect(userRepository.findByEmail).toHaveBeenCalledWith(
        registerDto.email,
      );
      expect(passwordManager.toHash).toHaveBeenCalledWith(registerDto.password);
      expect(userRepository.create).toHaveBeenCalled();
    });

    it("should throw ConflictError if email already exists", async () => {
      userRepository.findByEmail.mockResolvedValue(mockUser);

      await expect(userService.register(registerDto)).rejects.toThrow(
        ConflictError,
      );
      expect(passwordManager.toHash).not.toHaveBeenCalled();
      expect(userRepository.create).not.toHaveBeenCalled();
    });
  });

  describe("authenticate", () => {
    const email = "test@example.com";
    const password = "Password123";

    it("should authenticate user successfully", async () => {
      userRepository.findByEmail.mockResolvedValue(mockUser);
      passwordManager.compare.mockResolvedValue(true);
      jwtService.generateTokenPair.mockReturnValue({
        accessToken: "access_token",
        refreshToken: "refresh_token",
      });
      jwtService.getRefreshTokenExpirationDate.mockReturnValue(new Date());
      refreshTokenRepository.create.mockResolvedValue({} as RefreshToken);

      const result = await userService.authenticate(email, password);

      expect(result).toHaveProperty("user");
      expect(result).toHaveProperty("accessToken");
      expect(result).toHaveProperty("refreshToken");
      expect(userRepository.findByEmail).toHaveBeenCalledWith(email);
      expect(passwordManager.compare).toHaveBeenCalledWith(
        mockUser.password,
        password,
      );
    });

    it("should throw UnauthorizedError if user not found", async () => {
      userRepository.findByEmail.mockResolvedValue(null);

      await expect(userService.authenticate(email, password)).rejects.toThrow(
        UnauthorizedError,
      );
      expect(passwordManager.compare).not.toHaveBeenCalled();
    });

    it("should throw UnauthorizedError if password is invalid", async () => {
      userRepository.findByEmail.mockResolvedValue(mockUser);
      passwordManager.compare.mockResolvedValue(false);

      await expect(userService.authenticate(email, password)).rejects.toThrow(
        UnauthorizedError,
      );
    });
  });

  describe("refreshToken", () => {
    const refreshToken = "valid_refresh_token";
    const mockRefreshToken: RefreshToken = {
      id: "token-id",
      token: refreshToken,
      userId: mockUser.id,
      user: mockUser,
      expiresAt: new Date(Date.now() + 86400000), // 1 day
      revoked: false,
      createdAt: new Date(),
    };

    it("should refresh token successfully", async () => {
      jwtService.verifyRefreshToken.mockReturnValue({
        userId: mockUser.id,
        email: mockUser.email,
        type: "refresh",
      });
      refreshTokenRepository.findByToken.mockResolvedValue(mockRefreshToken);
      userRepository.findById.mockResolvedValue(mockUser);
      refreshTokenRepository.revokeToken.mockResolvedValue(true);
      jwtService.generateTokenPair.mockReturnValue({
        accessToken: "new_access_token",
        refreshToken: "new_refresh_token",
      });
      jwtService.getRefreshTokenExpirationDate.mockReturnValue(new Date());
      refreshTokenRepository.create.mockResolvedValue({} as RefreshToken);

      const result = await userService.refreshToken(refreshToken);

      expect(result).toHaveProperty("user");
      expect(result).toHaveProperty("accessToken");
      expect(result).toHaveProperty("refreshToken");
      expect(refreshTokenRepository.revokeToken).toHaveBeenCalledWith(
        refreshToken,
      );
    });

    it("should throw UnauthorizedError if token not found", async () => {
      jwtService.verifyRefreshToken.mockReturnValue({
        userId: mockUser.id,
        email: mockUser.email,
        type: "refresh",
      });
      refreshTokenRepository.findByToken.mockResolvedValue(null);

      await expect(userService.refreshToken(refreshToken)).rejects.toThrow(
        UnauthorizedError,
      );
    });

    it("should throw UnauthorizedError if token is revoked", async () => {
      jwtService.verifyRefreshToken.mockReturnValue({
        userId: mockUser.id,
        email: mockUser.email,
        type: "refresh",
      });
      refreshTokenRepository.findByToken.mockResolvedValue({
        ...mockRefreshToken,
        revoked: true,
      });

      await expect(userService.refreshToken(refreshToken)).rejects.toThrow(
        UnauthorizedError,
      );
    });

    it("should throw UnauthorizedError if token is expired", async () => {
      jwtService.verifyRefreshToken.mockReturnValue({
        userId: mockUser.id,
        email: mockUser.email,
        type: "refresh",
      });
      refreshTokenRepository.findByToken.mockResolvedValue({
        ...mockRefreshToken,
        expiresAt: new Date(Date.now() - 86400000), // 1 day
      });

      await expect(userService.refreshToken(refreshToken)).rejects.toThrow(
        UnauthorizedError,
      );
    });
  });

  describe("getProfile", () => {
    it("should return user profile successfully", async () => {
      userRepository.findById.mockResolvedValue(mockUser);

      const result = await userService.getProfile(mockUser.id);

      expect(result.id).toBe(mockUser.id);
      expect(result.email).toBe(mockUser.email);
      expect(result).not.toHaveProperty("password");
    });

    it("should throw NotFoundError if user not found", async () => {
      userRepository.findById.mockResolvedValue(null);

      await expect(userService.getProfile(mockUser.id)).rejects.toThrow(
        NotFoundError,
      );
    });
  });

  describe("updateProfile", () => {
    const updateDto = {
      firstName: "MockU",
      lastName: "UserU",
    };

    it("should update user profile successfully", async () => {
      const updatedUser = { ...mockUser, ...updateDto };
      userRepository.findById.mockResolvedValue(mockUser);
      userRepository.update.mockResolvedValue(updatedUser);

      const result = await userService.updateProfile(mockUser.id, updateDto);

      expect(result.firstName).toBe(updateDto.firstName);
      expect(result.lastName).toBe(updateDto.lastName);
      expect(userRepository.update).toHaveBeenCalledWith(
        mockUser.id,
        updateDto,
      );
    });

    it("should throw NotFoundError if user not found", async () => {
      userRepository.findById.mockResolvedValue(null);

      await expect(
        userService.updateProfile(mockUser.id, updateDto),
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe("logout", () => {
    it("should logout user successfully", async () => {
      const refreshToken = "valid_refresh_token";
      refreshTokenRepository.revokeToken.mockResolvedValue(true);

      await userService.logout(refreshToken);

      expect(refreshTokenRepository.revokeToken).toHaveBeenCalledWith(
        refreshToken,
      );
    });
  });
});
