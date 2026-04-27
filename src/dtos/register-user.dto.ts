import {
    IsEmail,
    IsNotEmpty,
    IsString,
    MinLength,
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
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim().toLowerCase() : value
    )
    email!: string;

    @IsString()
    @MinLength(8, { message: 'Password must be at least 8 characters long' })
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
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value
    )
    firstName!: string;

    @IsString()
    @IsNotEmpty({ message: 'lastName is required' })
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value
    )
    lastName!: string;
}
