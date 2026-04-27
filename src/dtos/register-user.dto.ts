import {
    IsEmail,
    IsNotEmpty,
    IsString,
    MinLength,
    MaxLength,
    Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';

/**
 * @openapi
 * components:
 *   schemas:
 *     RegisterUserRequest:
 *       type: object
 *       required:
 *         - email
 *         - password
 *         - firstName
 *         - lastName
 *       properties:
 *         email:
 *           type: string
 *           format: email
 *         password:
 *           type: string
 *           format: password
 *           minLength: 8
 *         firstName:
 *           type: string
 *         lastName:
 *           type: string
 */
export class RegisterUserRequest {
    @IsEmail({}, { message: 'A valid email address is required' })
    @MaxLength(255, { message: 'Email must not exceed 255 characters' })
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim().toLowerCase() : value
    )
    email!: string;

    @IsString()
    @MinLength(8, { message: 'Password must be at least 8 characters long' })
    @MaxLength(128, { message: 'Password must not exceed 128 characters' })
    @Matches(/[A-Z]/, {
        message: 'Password must contain at least one uppercase letter',
    })
    @Matches(/[a-z]/, {
        message: 'Password must contain at least one lowercase letter',
    })
    @Matches(/[0-9]/, {
        message: 'Password must contain at least one numeric digit',
    })
    password!: string;

    @IsString()
    @IsNotEmpty({ message: 'firstName is required' })
    @MaxLength(100, { message: 'First name must not exceed 100 characters' })
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value
    )
    firstName!: string;

    @IsString()
    @IsNotEmpty({ message: 'lastName is required' })
    @MaxLength(100, { message: 'Last name must not exceed 100 characters' })
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value
    )
    lastName!: string;
}
