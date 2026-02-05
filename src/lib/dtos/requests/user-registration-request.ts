import {
    IsEmail,
    IsString,
    Matches,
    MinLength,
    MaxLength,
    IsDefined,
} from "class-validator";

export class UserRegistrationRequest {
  @IsDefined({ message: "Missing required field: email" })
  @IsEmail()
      email!: string;

  @IsString({ message: "Missing required field: password" })
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  @Matches(/[A-Z]/, {
      message: "Password must contain at least one uppercase letter",
  })
  @Matches(/[a-z]/, {
      message: "Password must contain at least one lowercase letter",
  })
  @Matches(/[0-9]/, { message: "Password must contain at least one number" })
      password!: string;

  @IsDefined({ message: "Missing required field: firstName" })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
      firstName!: string;

  @IsDefined({ message: "Missing required field: lastName" })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
      lastName!: string;
}
