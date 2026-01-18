import {
  RegisterUserDto,
  UpdateProfileDto,
  PublicUserDto,
} from "../../dto/user";

/**
 * User service interface
 * Handles user registration, authentication, and profile management
 */
export interface UserService {
  register(userData: RegisterUserDto): Promise<PublicUserDto>;
  authenticate(email: string, password: string): Promise<string>;
  getProfile(userId: string): Promise<PublicUserDto>;
  updateProfile(userId: string, data: UpdateProfileDto): Promise<PublicUserDto>;
}
