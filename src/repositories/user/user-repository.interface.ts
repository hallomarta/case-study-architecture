import { User } from "../../entities/user";
import { CreateUserDto, UpdateUserDto } from "../../dto/user";

/**
 * User repository interface
 * Abstracts database access for user entities
 */
export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  create(userData: CreateUserDto): Promise<User>;
  update(id: string, userData: UpdateUserDto): Promise<User>;
}
