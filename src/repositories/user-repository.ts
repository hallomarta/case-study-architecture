import { injectable, inject } from "inversify";
import { Repository, DataSource } from "typeorm";
import { User } from "../entities/user";
import { CreateUserDto, UpdateUserDto } from "../lib/dtos/user.dto";

@injectable()
export class UserRepository {
  private repository: Repository<User>;

  constructor(@inject(DataSource) private dataSource: DataSource) {
    this.repository = this.dataSource.getRepository(User);
  }

  async findByEmail(
    email: string,
    withPassword?: boolean
  ): Promise<User | null> {
    const query = this.repository
      .createQueryBuilder("user")
      .where("user.email = :email", { email });

    if (withPassword) {
      query.addSelect("user.password");
    }

    return await query.getOne();
  }

  async findById(id: string): Promise<User | null> {
    return this.repository.findOne({ where: { id } });
  }

  async create(userData: CreateUserDto): Promise<User> {
    const user = this.repository.create(userData);
    return await this.repository.save(user);
  }

  async update(id: string, userData: UpdateUserDto): Promise<void> {
    await this.repository.update(id, userData);
  }
}
