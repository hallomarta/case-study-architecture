import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';

/**
 * @openapi
 * components:
 *   schemas:
 *     LoginRequest:
 *       type: object
 *       required:
 *         - email
 *         - password
 *       properties:
 *         email:
 *           type: string
 *           format: email
 *         password:
 *           type: string
 *           format: password
 */
export class LoginRequest {
    @IsEmail({}, { message: 'A valid email address is required' })
    @MaxLength(255, { message: 'Email must not exceed 255 characters' })
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim().toLowerCase() : value
    )
    email!: string;

    @IsString()
    @IsNotEmpty({ message: 'Password is required' })
    @MaxLength(128, { message: 'Password must not exceed 128 characters' })
    password!: string;
}
