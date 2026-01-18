import { IsNotEmpty, IsString } from "class-validator";
import { IsValidEmail } from "../../lib/validators";

/**
 * DTO for requesting a password reset
 */
export class RequestPasswordResetDto {
  @IsNotEmpty({ message: "Email is required" })
  @IsString({ message: "Email must be a string" })
  @IsValidEmail({ message: "Invalid email format" })
  email!: string;
}
