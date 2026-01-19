import {
  IsEmail,
  IsString,
  MinLength,
  MaxLength,
  Matches,
  IsNotEmpty,
  IsOptional,
} from "class-validator";

export class RegisterUserDto {
  @IsEmail({}, { message: "Invalid email format" })
  @IsNotEmpty({ message: "Email is required" })
  email!: string;

  @IsString()
  @MinLength(8, { message: "Password must be at least 8 characters long" })
  @MaxLength(128, { message: "Password must not exceed 128 characters" })
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@.#$!%*?&])[A-Za-z\d@.#$!%*&]{8,128}$/,
    {
      message:
        "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character",
    },
  )
  password!: string;

  @IsString()
  @IsNotEmpty({ message: "First name is required" })
  @MinLength(1, { message: "First name must not be empty" })
  @MaxLength(100, { message: "First name must not exceed 100 characters" })
  firstName!: string;

  @IsString()
  @IsNotEmpty({ message: "Last name is required" })
  @MinLength(1, { message: "Last name must not be empty" })
  @MaxLength(100, { message: "Last name must not exceed 100 characters" })
  lastName!: string;
}

export class LoginUserDto {
  @IsEmail({}, { message: "Invalid email format" })
  @IsNotEmpty({ message: "Email is required" })
  email!: string;

  @IsString()
  @IsNotEmpty({ message: "Password is required" })
  password!: string;
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(1, { message: "First name must not be empty" })
  @MaxLength(100, { message: "First name must not exceed 100 characters" })
  firstName?: string;

  @IsOptional()
  @IsString()
  @MinLength(1, { message: "Last name must not be empty" })
  @MaxLength(100, { message: "Last name must not exceed 100 characters" })
  lastName?: string;
}

export class RefreshTokenDto {
  @IsString()
  @IsNotEmpty({ message: "Refresh token is required" })
  refreshToken!: string;
}

export class UserResponseDto {
  id!: string;
  email!: string;
  firstName!: string;
  lastName!: string;
  createdAt!: Date;
  updatedAt!: Date;
}

export class AuthResponseDto {
  user!: UserResponseDto;
  accessToken!: string;
  refreshToken!: string;
}

export class RequestPasswordResetDto {
  @IsEmail({}, { message: "Invalid email format" })
  @IsNotEmpty({ message: "Email is required" })
  email!: string;
}

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty({ message: "Reset token is required" })
  token!: string;

  @IsString()
  @MinLength(8, { message: "Password must be at least 8 characters long" })
  @MaxLength(128, { message: "Password must not exceed 128 characters" })
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@.#$!%*?&])[A-Za-z\d@.#$!%*&]{8,128}$/,
    {
      message:
        "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character",
    },
  )
  newPassword!: string;
}
