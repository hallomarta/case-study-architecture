import { inject, injectable } from "inversify";
import { DataSource, Repository } from "typeorm";

import { User } from "../entities/user";
import { TYPES } from "../lib";

@injectable()
export class UserRepository {
  private repo: Repository<User>;

  constructor(@inject(TYPES.DB) private dataSource: DataSource) {
    this.repo = this.dataSource.getRepository(User);
  }

  findByEmail(email: string) {
    return this.repo.findOne({ where: { email } });
  }

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  create(data: Partial<User>) {
    const user = this.repo.create(data);
    return this.repo.save(user);
  }

  async update(id: string, data: Partial<User>) {
    await this.repo.update(id, data);
    return this.findById(id);
  }
}
