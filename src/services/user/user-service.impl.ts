import { injectable, inject } from "inversify";
import * as jwt from "jsonwebtoken";
import { User } from "../../entities/user";
import { UserRepository } from "../../repositories/user/user-repository.interface";
import { CreateUserDto, UpdateUserDto } from "../../dto/user";
import { PasswordManagerService } from "../password-manager-service";
import { UserService } from "./user-service.interface";
import {
  RegisterUserDto,
  UpdateProfileDto,
  PublicUserDto,
} from "../../dto/user";
import {
  ValidationError,
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} from "../../common/errors";
import { EmailValidator, PasswordValidator } from "../../lib/validators";
import { TYPES, getRequiredEnvVar, getEnvVar } from "../../common/types";
import { JwtPayload } from "../../common/types/jwt-payload";

@injectable()
export class UserServiceImpl implements UserService {
  constructor(
    @inject(TYPES.UserRepository)
    private userRepository: UserRepository,
    @inject(TYPES.PasswordManagerService)
    private passwordManagerService: PasswordManagerService
  ) {}

  /**
   * Converts User entity to PublicUserDto, excluding password
   */
  private toPublicUser(user: User): PublicUserDto {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  /**
   * Registers a new user
   * @param userData - User registration data
   * @returns Public user data without password
   * @throws ValidationError if validation fails
   * @throws ConflictError if email already exists
   */
  async register(userData: RegisterUserDto): Promise<PublicUserDto> {
    // Normalize and validate required fields
    const normalizedEmail = userData.email?.trim() || "";
    const normalizedPassword = userData.password?.trim() || "";
    const normalizedFirstName = userData.firstName?.trim() || "";
    const normalizedLastName = userData.lastName?.trim() || "";

    if (normalizedEmail.length === 0) {
      throw new ValidationError("Email is required");
    }
    if (normalizedPassword.length === 0) {
      throw new ValidationError("Password is required");
    }
    if (normalizedFirstName.length === 0) {
      throw new ValidationError("First name is required");
    }
    if (normalizedLastName.length === 0) {
      throw new ValidationError("Last name is required");
    }

    // Validate email format (after trimming)
    if (!EmailValidator.validate(normalizedEmail)) {
      throw new ValidationError("Invalid email format");
    }

    // Validate password policy
    if (!PasswordValidator.validate(normalizedPassword)) {
      throw new ValidationError(PasswordValidator.getErrorMessage());
    }

    // Check email uniqueness
    const emailLowercase = normalizedEmail.toLowerCase();
    const existingUser = await this.userRepository.findByEmail(emailLowercase);
    if (existingUser) {
      throw new ConflictError(
        `User with email ${normalizedEmail} already exists`
      );
    }

    // Hash password
    const hashedPassword = await this.passwordManagerService.toHash(
      normalizedPassword
    );

    // Create user
    const createUserDto: CreateUserDto = {
      email: emailLowercase,
      password: hashedPassword,
      firstName: normalizedFirstName,
      lastName: normalizedLastName,
    };

    const user = await this.userRepository.create(createUserDto);

    // Return public user data
    return this.toPublicUser(user);
  }

  /**
   * Authenticates a user and returns JWT token
   * @param email - User email
   * @param password - User password
   * @returns JWT token string
   * @throws ValidationError if email or password is missing
   * @throws UnauthorizedError if credentials are invalid
   */
  async authenticate(email: string, password: string): Promise<string> {
    // Validate inputs
    if (!email || email.trim().length === 0) {
      throw new ValidationError("Email is required");
    }
    if (!password || password.trim().length === 0) {
      throw new ValidationError("Password is required");
    }

    // Find user by email
    const user = await this.userRepository.findByEmail(
      email.trim().toLowerCase()
    );

    // Always perform password comparison to prevent timing attacks
    // If user not found, use a dummy hash comparison
    let isValid = false;
    if (user) {
      isValid = await this.passwordManagerService.compare(
        user.password,
        password
      );
    } else {
      // Perform dummy comparison to prevent timing attacks
      // Format: 64 hex chars (32 bytes salt) : 128 hex chars (64 bytes hash)
      const dummySalt = "0".repeat(64);
      const dummyHash = "0".repeat(128);
      const dummyPasswordHash = `${dummySalt}:${dummyHash}`;
      await this.passwordManagerService.compare(dummyPasswordHash, password);
    }

    if (!user || !isValid) {
      throw new UnauthorizedError("Invalid credentials");
    }

    const jwtSecret = getRequiredEnvVar("JWT_SECRET");
    const jwtExpiresIn = getEnvVar("JWT_EXPIRES_IN") || "24h";

    const payload: JwtPayload = {
      userId: user.id,
      email: user.email,
    };

    const token = jwt.sign(payload, jwtSecret, {
      expiresIn: jwtExpiresIn,
    } as jwt.SignOptions);

    return token;
  }

  /**
   * Gets user profile by ID
   * @param userId - User UUID
   * @returns Public user data without password
   * @throws ValidationError if userId is missing
   * @throws NotFoundError if user is not found
   */
  async getProfile(userId: string): Promise<PublicUserDto> {
    // Validate userId
    if (!userId || userId.trim().length === 0) {
      throw new ValidationError("User ID is required");
    }

    // Find user
    const user = await this.userRepository.findById(userId.trim());

    if (!user) {
      throw new NotFoundError(`User with id ${userId} not found`);
    }

    // Return public user data
    return this.toPublicUser(user);
  }

  /**
   * Updates user profile
   * @param userId - User UUID
   * @param data - Update data (firstName and/or lastName)
   * @returns Public user data without password
   * @throws ValidationError if userId is missing or data is invalid
   * @throws NotFoundError if user is not found
   */
  async updateProfile(
    userId: string,
    data: UpdateProfileDto
  ): Promise<PublicUserDto> {
    // Validate userId
    if (!userId || userId.trim().length === 0) {
      throw new ValidationError("User ID is required");
    }

    // Validate at least one field is provided
    if (
      (!data.firstName || data.firstName.trim().length === 0) &&
      (!data.lastName || data.lastName.trim().length === 0)
    ) {
      throw new ValidationError(
        "At least one field (firstName or lastName) must be provided"
      );
    }

    // Check if user exists
    const existingUser = await this.userRepository.findById(userId.trim());
    if (!existingUser) {
      throw new NotFoundError(`User with id ${userId} not found`);
    }

    // Prepare update data (only firstName and lastName allowed)
    const updateData: UpdateUserDto = {};

    if (data.firstName && data.firstName.trim().length > 0) {
      updateData.firstName = data.firstName.trim();
    }

    if (data.lastName && data.lastName.trim().length > 0) {
      updateData.lastName = data.lastName.trim();
    }

    // Update user
    const user = await this.userRepository.update(userId.trim(), updateData);

    // Return public user data
    return this.toPublicUser(user);
  }
}
