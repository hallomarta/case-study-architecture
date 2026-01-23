import { injectable, inject } from "inversify";
import { StringValue } from "ms";
import jwt from "jsonwebtoken";
import { UserRepository } from "../repositories";
import { PasswordManagerService } from "./password-manager-service";
import { CreateUserDto, UpdateProfileDto } from "lib/dtos/user.dto";
import { User } from "../entities/user";
import dotenv from "dotenv";

dotenv.config();

@injectable()
export class UserService {
  constructor(
    @inject("UserRepository") private userRepository: UserRepository,
    @inject("PasswordManagerService")
    private passwordManager: PasswordManagerService
  ) {}

  async register(userData: CreateUserDto): Promise<User> {
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d]{8,}$/;
    if (!passwordRegex.test(userData.password)) {
      throw new Error(
        "Password must be at least 8 characters long, contain one uppercase letter, one lowercase letter, and one number"
      );
    }

    const existingUser = await this.userRepository.findByEmail(userData.email);

    if (existingUser) {
      throw new Error("Email already in use");
    }

    const hashedPassword = await this.passwordManager.toHash(userData.password);

    return this.userRepository.create({
      ...userData,
      password: hashedPassword,
    });
  }

  async authenticate(
    email: string,
    password: string
  ): Promise<{ token: string; user: User }> {
    const user = await this.userRepository.findByEmail(email, true);

    if (!user) throw new Error("Invalid credentials");

    const isMatch = await this.passwordManager.compare(user.password, password);

    if (!isMatch) throw new Error("Invalid credentials");

    const token = jwt.sign(
      { userId: user.id, email: user.email },
      process.env.JWT_SECRET!,
      { expiresIn: process.env.JWT_EXPIRES_IN as StringValue }
    );

    return { token, user };
  }

  async getProfile(userId: string): Promise<User | null> {
    return this.userRepository.findById(userId);
  }

  async updateProfile(userId: string, data: UpdateProfileDto): Promise<void> {
    if (data.password) {
      const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
      if (!passwordRegex.test(data.password)) {
        throw new Error("Password does not meet complexity requirements");
      }
      data.password = await this.passwordManager.toHash(data.password);
    }

    await this.userRepository.update(userId, data);
  }
}
