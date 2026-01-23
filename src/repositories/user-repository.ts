import { inject, injectable } from 'inversify';
import type { DataSource, Repository } from 'typeorm';
import { User } from '../entities/user';
import { TYPES } from '../lib/types';
import type { RegisterUserDto, UpdateProfileDto } from '../schemas/user.schema';

export interface UserRepository {
    findByEmail(email: string): Promise<User | null>;
    findById(id: string): Promise<User | null>;
    create(userData: RegisterUserDto & { password: string }): Promise<User>;
    update(
        id: string,
        data: UpdateProfileDto & { password?: string; lastLoginAt?: Date }
    ): Promise<User | null>;
}

@injectable()
export class UserRepositoryImpl implements UserRepository {
    private repository: Repository<User>;

    constructor(@inject(TYPES.DB) dataSource: DataSource) {
        this.repository = dataSource.getRepository(User);
    }

    async findByEmail(email: string): Promise<User | null> {
        return this.repository.findOne({ where: { email } });
    }

    async findById(id: string): Promise<User | null> {
        return this.repository.findOne({ where: { id } });
    }

    async create(
        userData: RegisterUserDto & { password: string }
    ): Promise<User> {
        const user = this.repository.create(userData);
        return this.repository.save(user);
    }

    async update(
        id: string,
        data: UpdateProfileDto & { password?: string; lastLoginAt?: Date }
    ): Promise<User | null> {
        const user = await this.repository.findOne({ where: { id } });
        if (!user) {
            return null;
        }

        // Update only provided fields
        if (data.firstName !== undefined) {
            user.firstName = data.firstName;
        }
        if (data.lastName !== undefined) {
            user.lastName = data.lastName;
        }
        if (data.password !== undefined) {
            user.password = data.password;
        }
        if (data.lastLoginAt !== undefined) {
            user.lastLoginAt = data.lastLoginAt;
        }

        return this.repository.save(user);
    }
}
