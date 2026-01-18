import { IsNotEmpty, IsString } from "class-validator";

/**
 * DTO for refresh token request
 */
export class RefreshTokenDto {
  @IsNotEmpty({ message: "Refresh token is required" })
  @IsString({ message: "Refresh token must be a string" })
  refreshToken!: string;
}
