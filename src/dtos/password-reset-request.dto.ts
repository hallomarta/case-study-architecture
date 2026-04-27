import { IsEmail, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';

/**
 * @openapi
 * components:
 *   schemas:
 *     PasswordResetRequest:
 *       type: object
 *       required:
 *         - email
 *       properties:
 *         email:
 *           type: string
 *           format: email
 */
export class PasswordResetRequest {
    @IsEmail({}, { message: 'A valid email address is required' })
    @MaxLength(255, { message: 'Email must not exceed 255 characters' })
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim().toLowerCase() : value
    )
    email!: string;
}
