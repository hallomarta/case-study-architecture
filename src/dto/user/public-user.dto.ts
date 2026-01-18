/**
 * DTO for public user data (excludes sensitive information like password)
 */
export interface PublicUserDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  createdAt: Date;
  updatedAt: Date;
}
