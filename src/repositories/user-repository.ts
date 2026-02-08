import { injectable, inject } from 'inversify';
import { DataSource, Repository } from 'typeorm';
import { User } from '../entities';
import { TYPES } from '../lib';
import { RegisterUserDto } from '../dto';

export interface UserRepository {
    findByEmail(email: string): Promise<User | null>;
    findById(id: string): Promise<User | null>;
    create(userData: RegisterUserDto & { password: string }): Promise<User>;
    update(id: string, userData: Partial<User>): Promise<User>;
}

@injectable()
export class UserRepositoryImpl implements UserRepository {
    private repository: Repository<User>;

    constructor(@inject(TYPES.DB) private dataSource: DataSource) {
        this.repository = this.dataSource.getRepository(User);
    }

    async findByEmail(email: string): Promise<User | null> {
        return this.repository.findOne({ where: { email } });
    }

    async findById(id: string): Promise<User | null> {
        return this.repository.findOne({ where: { id } });
    }

    async create(
        userData: RegisterUserDto & { password: string },
    ): Promise<User> {
        const user = this.repository.create({
            email: userData.email,
            password: userData.password,
            firstName: userData.firstName,
            lastName: userData.lastName,
        });
        return this.repository.save(user);
    }

    async update(id: string, userData: Partial<User>): Promise<User> {
        await this.repository.update(id, userData);
        const updated = await this.findById(id);
        if (!updated) {
            throw new Error('User not found');
        }
        return updated;
    }
}