import { IsEmail, IsString, MinLength, MaxLength, Matches } from 'class-validator';

export class RegisterUserDto {
    @IsEmail({}, { message: 'Invalid email format' })
    @MaxLength(254, { message: 'Email must be at most 254 characters' })
    email!: string;

    @IsString()
    @MinLength(8, { message: 'Password must be at least 8 characters' })
    @MaxLength(128, { message: 'Password must be at most 128 characters' })
    @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
        message:
            'Password must contain at least one uppercase letter, one lowercase letter, and one number',
    })
    password!: string;

    @IsString()
    @MinLength(1, { message: 'First name is required' })
    @MaxLength(100, { message: 'First name must be at most 100 characters' })
    firstName!: string;

    @IsString()
    @MinLength(1, { message: 'Last name is required' })
    @MaxLength(100, { message: 'Last name must be at most 100 characters' })
    lastName!: string;
}
