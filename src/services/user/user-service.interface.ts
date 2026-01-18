import {
  RegisterUserDto,
  UpdateProfileDto,
  PublicUserDto,
  TokenResponseDto,
} from "../../dto/user";

/**
 * User service interface
 * Handles user registration, authentication, and profile management
 */
export interface UserService {
  register(userData: RegisterUserDto): Promise<PublicUserDto>;
  authenticate(email: string, password: string): Promise<TokenResponseDto>;
  refreshToken(refreshToken: string): Promise<TokenResponseDto>;
  getProfile(userId: string): Promise<PublicUserDto>;
  updateProfile(userId: string, data: UpdateProfileDto): Promise<PublicUserDto>;
  requestPasswordReset(email: string): Promise<void>;
  resetPassword(token: string, newPassword: string): Promise<void>;
}
