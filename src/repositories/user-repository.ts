import { inject, injectable } from "inversify";
import { Repository, DataSource } from "typeorm";
import { User } from "../entities";

export interface CreateUserData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface UpdateUserData {
  firstName?: string;
  lastName?: string;
}

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  create(userData: CreateUserData): Promise<User>;
  update(id: string, userData: UpdateUserData): Promise<User | null>;
}

@injectable()
export class UserRepositoryImpl implements UserRepository {
  private repository: Repository<User>;

  constructor(@inject(DataSource) dataSource: DataSource) {
    this.repository = dataSource.getRepository(User);
  }

  async findByEmail(email: string) {
    return this.repository.findOne({ where: { email } });
  }

  async findById(id: string) {
    return this.repository.findOne({ where: { id } });
  }

  async create(userData: CreateUserData) {
    const user = this.repository.create(userData);
    return this.repository.save(user);
  }

  async update(id: string, userData: UpdateUserData) {
    await this.repository.update(id, userData);
    return this.findById(id);
  }

  //   async delete(id: string): Promise<boolean> {
  //     // Delete User
  //   }
}
