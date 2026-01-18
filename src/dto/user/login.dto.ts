import { IsNotEmpty, IsString } from "class-validator";
import { IsValidEmail } from "../../lib/validators";

/**
 * DTO for user login request
 */
export class LoginDto {
  @IsNotEmpty({ message: "Email is required" })
  @IsString({ message: "Email must be a string" })
  @IsValidEmail({ message: "Invalid email format" })
  email!: string;

  @IsNotEmpty({ message: "Password is required" })
  @IsString({ message: "Password must be a string" })
  password!: string;
}
