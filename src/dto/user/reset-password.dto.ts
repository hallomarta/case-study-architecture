import { IsNotEmpty, IsString } from "class-validator";
import { IsValidPassword } from "../../lib/validators";

/**
 * DTO for resetting password with token
 */
export class ResetPasswordDto {
  @IsNotEmpty({ message: "Token is required" })
  @IsString({ message: "Token must be a string" })
  token!: string;

  @IsNotEmpty({ message: "New password is required" })
  @IsString({ message: "New password must be a string" })
  @IsValidPassword({
    message:
      "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number",
  })
  newPassword!: string;
}
