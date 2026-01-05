import jwt from "jsonwebtoken";
import { inject, injectable } from "inversify";

import { User } from "entities";
import { PasswordManagerService } from "./password-manager-service";
import { UserRepository } from "../repositories/user-repository";
import { BadRequestError, UserDto } from "../lib";
import { TYPES } from "../lib";

function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export interface IUserService {
  register(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }): Promise<any>;

  authenticate(email: string, password: string): Promise<{ token: string }>;

  getProfile(userId: string): Promise<any>;

  updateProfile(
    userId: string,
    data: { firstName?: string; lastName?: string }
  ): Promise<any>;
}

@injectable()
export class UserService implements IUserService {
  constructor(
    @inject(TYPES.UserRepository) private users: UserRepository,
    @inject(TYPES.PasswordManagerService)
    private passwordManager: PasswordManagerService
  ) {}

  async register(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }) {
    const existing = await this.users.findByEmail(data.email);
    if (existing) {
      throw new BadRequestError("Email already in use");
    }

    const hashed = await this.passwordManager.toHash(data.password);

    const user = await this.users.create({
      ...data,
      password: hashed,
    });

    return toUserDto(user);
  }

  async authenticate(email: string, password: string) {
    const user = await this.users.findByEmail(email);
    if (!user) throw new BadRequestError("Invalid credentials");

    const valid = await this.passwordManager.compare(user.password, password);
    if (!valid) throw new BadRequestError("Invalid credentials");

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET!, {
      expiresIn: process.env.JWT_EXPIRES_IN,
    });

    return { token };
  }

  async getProfile(userId: string) {
    const user = await this.users.findById(userId);
    if (!user) throw new BadRequestError("User not found");

    return toUserDto(user);
  }

  async updateProfile(
    userId: string,
    data: { firstName?: string; lastName?: string }
  ) {
    const user = await this.users.update(userId, data);
    if (!user) throw new BadRequestError("User not found");

    return toUserDto(user);
  }
}
