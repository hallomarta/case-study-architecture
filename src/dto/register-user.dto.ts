import { IsEmail, IsString, MinLength, Matches } from 'class-validator';

export class RegisterUserDto {
    @IsEmail({}, { message: 'Invalid email format' })
    email!: string;

    @IsString()
    @MinLength(8, { message: 'Password must be at least 8 characters' })
    @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
        message:
            'Password must contain at least one uppercase letter, one lowercase letter, and one number',
    })
    password!: string;

    @IsString()
    @MinLength(1, { message: 'First name is required' })
    firstName!: string;

    @IsString()
    @MinLength(1, { message: 'Last name is required' })
    lastName!: string;
}
