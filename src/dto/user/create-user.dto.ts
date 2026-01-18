/**
 * DTO for creating a user in the repository layer
 */
export interface CreateUserDto {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}
