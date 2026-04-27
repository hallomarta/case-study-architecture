import { injectable, inject } from 'inversify';
import { DataSource, Repository } from 'typeorm';

import { User } from '../entities/user';
import { TYPES } from '../lib/types';
import { NotFoundError } from '../lib/errors';

export interface CreateUserDto {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
}

export interface UpdateUserDto {
    firstName?: string;
    lastName?: string;
}

export interface UserRepository {
    findByEmail(email: string): Promise<User | null>;
    findById(id: string): Promise<User | null>;
    create(data: CreateUserDto): Promise<User>;
    update(id: string, data: UpdateUserDto): Promise<User>;
    updatePassword(id: string, passwordHash: string): Promise<void>;
}

@injectable()
export class UserRepositoryImpl implements UserRepository {
    private readonly repo: Repository<User>;

    constructor(@inject(TYPES.DB) dataSource: DataSource) {
        this.repo = dataSource.getRepository(User);
    }

    async findByEmail(email: string): Promise<User | null> {
        return this.repo.findOne({ where: { email } });
    }

    async findById(id: string): Promise<User | null> {
        return this.repo.findOne({ where: { id } });
    }

    async create(data: CreateUserDto): Promise<User> {
        const user = this.repo.create(data);
        return this.repo.save(user);
    }

    async update(id: string, data: UpdateUserDto): Promise<User> {
        const user = await this.repo.findOne({ where: { id } });
        if (!user) {
            throw new NotFoundError('User not found');
        }
        if (data.firstName !== undefined) {
            user.firstName = data.firstName;
        }
        if (data.lastName !== undefined) {
            user.lastName = data.lastName;
        }
        return this.repo.save(user);
    }

    async updatePassword(id: string, passwordHash: string): Promise<void> {
        await this.repo.update(id, { password: passwordHash });
    }
}
