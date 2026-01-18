import { IsOptional, IsString, Length } from "class-validator";

/**
 * DTO for updating user profile
 */
export class UpdateProfileDto {
  @IsOptional()
  @IsString({ message: "First name must be a string" })
  @Length(1, 100, {
    message: "First name must be between 1 and 100 characters",
  })
  firstName?: string;

  @IsOptional()
  @IsString({ message: "Last name must be a string" })
  @Length(1, 100, { message: "Last name must be between 1 and 100 characters" })
  lastName?: string;
}
