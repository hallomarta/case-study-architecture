import { inject, injectable } from "inversify";
import { TYPES } from "../lib/types";
import { UserRepository } from "../repositories/user-repository";
import { PasswordManagerService } from "./password-manager-service";

import * as jwt from "jsonwebtoken";
import {
    CreateUserDto,
    UpdateUserDto,
    UserRegistrationRequest,
} from "../lib/dtos";

export type RegisterResult =
  | { ok: true; user: PublicUserProfile }
  | { ok: false; reason: "EMAIL_ALREADY_EXISTS" };

export type PublicUserProfile = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  createdAt: Date;
  updatedAt: Date;
};

@injectable()
export class UserService {
    constructor(
    @inject(TYPES.UserRepository)
    private readonly userRepository: UserRepository,
    @inject(TYPES.PasswordManagerService)
    private readonly passwordManagerService: PasswordManagerService
    ) {}

    async register(userData: UserRegistrationRequest): Promise<RegisterResult> {
        const normalizedEmail = userData.email.trim().toLowerCase();

        const existingUser = await this.userRepository.findByEmail(normalizedEmail);
        if (existingUser) {
            return { ok: false, reason: "EMAIL_ALREADY_EXISTS" };
        }

        const hashedPassword = await this.passwordManagerService.toHash(
            userData.password
        );

        const createUserDto: CreateUserDto = {
            email: normalizedEmail,
            firstName: userData.firstName.trim(),
            lastName: userData.lastName.trim(),
            hashed_password: hashedPassword,
        };

        const savedUser = await this.userRepository.create(createUserDto);

        return {
            ok: true,
            user: this.toPublicProfile(savedUser),
        };
    }

    async authenticate(
        email: string,
        password: string
    ): Promise<{ token: string }> {
        const normalizedEmail = email.trim().toLowerCase();

        const userWithPassword = await this.userRepository.findByEmailWithPassword(
            normalizedEmail
        );
        if (!userWithPassword) {
            throw new Error("INVALID_CREDENTIALS");
        }

        const passwordMatches = await this.passwordManagerService.compare(
            userWithPassword.hashed_password,
            password
        );

        if (!passwordMatches) {
            throw new Error("INVALID_CREDENTIALS");
        }

        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            throw new Error("JWT_SECRET_NOT_CONFIGURED");
        }

        const token = jwt.sign(
            { userId: userWithPassword.id, email: userWithPassword.email },
            jwtSecret,
            { expiresIn: "1h" }
        );

        return { token };
    }

    async getProfile(userId: string): Promise<PublicUserProfile> {
        const user = await this.userRepository.findById(userId);
        if (!user) {
            throw new Error("USER_NOT_FOUND");
        }

        return this.toPublicProfile(user);
    }

    async updateProfile(
        userId: string,
        data: UpdateUserDto
    ): Promise<PublicUserProfile> {
        const updateUserDto: UpdateUserDto = {};

        if (data.email !== undefined) updateUserDto.email = data.email;
        if (data.firstName !== undefined)
            updateUserDto.firstName = data.firstName.trim();
        if (data.lastName !== undefined)
            updateUserDto.lastName = data.lastName.trim();

        const updatedUser = await this.userRepository.update(userId, updateUserDto);
        if (!updatedUser) {
            throw new Error("USER_NOT_FOUND");
        }

        return this.toPublicProfile(updatedUser);
    }

    private toPublicProfile(user: any): PublicUserProfile {
        return {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
        };
    }
}
