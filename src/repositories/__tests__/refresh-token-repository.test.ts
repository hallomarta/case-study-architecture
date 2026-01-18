import { DataSource, Repository } from "typeorm";
import { RefreshTokenRepositoryImpl } from "../refresh-token/refresh-token-repository.impl";
import { RefreshToken } from "../../entities/refresh-token";
import { TYPES } from "../../common/types";

describe("RefreshTokenRepository", () => {
  let repository: RefreshTokenRepositoryImpl;
  let mockDataSource: jest.Mocked<DataSource>;
  let mockTypeOrmRepository: jest.Mocked<Repository<RefreshToken>>;

  const mockRefreshToken: RefreshToken = {
    id: "token-id-123",
    token: "hashed:token:value",
    userId: "user-id-123",
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
    createdAt: new Date(),
    updatedAt: new Date(),
  } as RefreshToken;

  beforeEach(() => {
    // Create mock TypeORM repository
    mockTypeOrmRepository = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
    } as any;

    // Create mock DataSource
    mockDataSource = {
      getRepository: jest.fn().mockReturnValue(mockTypeOrmRepository),
    } as any;

    // Create repository instance
    repository = new RefreshTokenRepositoryImpl(mockDataSource);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("findByToken", () => {
    it("should find refresh token by hashed token value", async () => {
      const hashedToken = "hashed:token:value";
      mockTypeOrmRepository.findOne.mockResolvedValue(mockRefreshToken);

      const result = await repository.findByToken(hashedToken);

      expect(result).toEqual(mockRefreshToken);
      expect(mockDataSource.getRepository).toHaveBeenCalledWith(RefreshToken);
      expect(mockTypeOrmRepository.findOne).toHaveBeenCalledWith({
        where: { token: hashedToken },
      });
    });

    it("should return null when token not found", async () => {
      mockTypeOrmRepository.findOne.mockResolvedValue(null);

      const result = await repository.findByToken("nonexistent:token");

      expect(result).toBeNull();
    });
  });

  describe("findByUserId", () => {
    it("should find refresh token by user ID", async () => {
      const userId = "user-id-123";
      mockTypeOrmRepository.findOne.mockResolvedValue(mockRefreshToken);

      const result = await repository.findByUserId(userId);

      expect(result).toEqual(mockRefreshToken);
      expect(mockDataSource.getRepository).toHaveBeenCalledWith(RefreshToken);
      expect(mockTypeOrmRepository.findOne).toHaveBeenCalledWith({
        where: { userId },
        order: { createdAt: "DESC" },
      });
    });

    it("should return null when user has no refresh token", async () => {
      mockTypeOrmRepository.findOne.mockResolvedValue(null);

      const result = await repository.findByUserId("nonexistent-user-id");

      expect(result).toBeNull();
    });
  });

  describe("create", () => {
    it("should create a new refresh token", async () => {
      const tokenData = {
        token: "hashed:token:value",
        userId: "user-id-123",
        expiresAt: new Date(),
      };

      mockTypeOrmRepository.create.mockReturnValue(mockRefreshToken as any);
      mockTypeOrmRepository.save.mockResolvedValue(mockRefreshToken);

      const result = await repository.create(tokenData);

      expect(result).toEqual(mockRefreshToken);
      expect(mockTypeOrmRepository.create).toHaveBeenCalledWith(tokenData);
      expect(mockTypeOrmRepository.save).toHaveBeenCalledWith(mockRefreshToken);
    });
  });

  describe("deleteByUserId", () => {
    it("should delete all refresh tokens for a user", async () => {
      const userId = "user-id-123";
      mockTypeOrmRepository.delete.mockResolvedValue({ affected: 1 } as any);

      await repository.deleteByUserId(userId);

      expect(mockDataSource.getRepository).toHaveBeenCalledWith(RefreshToken);
      expect(mockTypeOrmRepository.delete).toHaveBeenCalledWith({ userId });
    });
  });

  describe("delete", () => {
    it("should delete a specific refresh token by ID", async () => {
      const tokenId = "token-id-123";
      mockTypeOrmRepository.delete.mockResolvedValue({ affected: 1 } as any);

      await repository.delete(tokenId);

      expect(mockDataSource.getRepository).toHaveBeenCalledWith(RefreshToken);
      expect(mockTypeOrmRepository.delete).toHaveBeenCalledWith({
        id: tokenId,
      });
    });
  });

  describe("deleteExpired", () => {
    it("should delete all expired refresh tokens", async () => {
      const now = new Date();
      mockTypeOrmRepository.delete.mockResolvedValue({ affected: 5 } as any);

      await repository.deleteExpired();

      expect(mockDataSource.getRepository).toHaveBeenCalledWith(RefreshToken);
      expect(mockTypeOrmRepository.delete).toHaveBeenCalledWith({
        expiresAt: expect.any(Object), // LessThan(now)
      });
    });
  });
});
