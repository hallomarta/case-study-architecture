import { inject, injectable } from "inversify";
import { DataSource } from "typeorm";

import { User } from "../entities";
import { TYPES } from "../lib/types";
import { CreateUserDto, UpdateUserDto } from "../lib/dtos/";

@injectable()
export class UserRepository {
    constructor(
    @inject(TYPES.DataSource) private readonly dataSource: DataSource
    ) {}

    async findByEmail(email: string): Promise<User | null> {
        return this.dataSource
            .getRepository(User)
            .createQueryBuilder("user")
            .where("user.email = :email", { email })
            .getOne();
    }

    async findById(id: string): Promise<User | null> {
        return this.dataSource
            .getRepository(User)
            .createQueryBuilder("user")
            .where("user.id = :id", { id })
            .getOne();
    }

    // Authentication only
    async findByEmailWithPassword(email: string): Promise<User | null> {
        return this.dataSource
            .getRepository(User)
            .createQueryBuilder("user")
            .addSelect("user.hashed_password")
            .where("user.email = :email", { email })
            .getOne();
    }

    async create(userData: CreateUserDto): Promise<User> {
        const userRepository = this.dataSource.getRepository(User);

        const userEntity = userRepository.create({
            email: userData.email.trim().toLowerCase(),
            firstName: userData.firstName,
            lastName: userData.lastName,
            hashed_password: userData.hashed_password,
        });

        return await userRepository.save(userEntity);
    }

    async update(id: string, userData: UpdateUserDto): Promise<User | null> {
        const userRepository = this.dataSource.getRepository(User);

        const existingUser = await userRepository.findOne({ where: { id } });
        if (!existingUser) {
            return null;
        }

        // Only update provided fields
        if (userData.email !== undefined)
            existingUser.email = userData.email.trim().toLowerCase();
        if (userData.firstName !== undefined)
            existingUser.firstName = userData.firstName;
        if (userData.lastName !== undefined)
            existingUser.lastName = userData.lastName;
        if (userData.hashed_password !== undefined)
            existingUser.hashed_password = userData.hashed_password;

        return await userRepository.save(existingUser);
    }
}
