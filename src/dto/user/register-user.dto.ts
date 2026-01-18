import { IsNotEmpty, IsString, Length } from "class-validator";
import { IsValidEmail, IsValidPassword } from "../../lib/validators";

/**
 * DTO for user registration
 */
export class RegisterUserDto {
  @IsNotEmpty({ message: "Email is required" })
  @IsString({ message: "Email must be a string" })
  @IsValidEmail({ message: "Invalid email format" })
  email!: string;

  @IsNotEmpty({ message: "Password is required" })
  @IsString({ message: "Password must be a string" })
  @IsValidPassword({
    message:
      "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number",
  })
  password!: string;

  @IsNotEmpty({ message: "First name is required" })
  @IsString({ message: "First name must be a string" })
  @Length(1, 100, {
    message: "First name must be between 1 and 100 characters",
  })
  firstName!: string;

  @IsNotEmpty({ message: "Last name is required" })
  @IsString({ message: "Last name must be a string" })
  @Length(1, 100, { message: "Last name must be between 1 and 100 characters" })
  lastName!: string;
}
