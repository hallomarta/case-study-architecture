import { IsNotEmpty, IsString, MinLength, Matches } from 'class-validator';

/**
 * @openapi
 * components:
 *   schemas:
 *     PasswordResetConfirmRequest:
 *       type: object
 *       required:
 *         - token
 *         - newPassword
 *       properties:
 *         token:
 *           type: string
 *         newPassword:
 *           type: string
 *           format: password
 *           minLength: 8
 */
export class PasswordResetConfirmRequest {
    @IsString()
    @IsNotEmpty({ message: 'Token is required' })
    token!: string;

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
    newPassword!: string;
}
