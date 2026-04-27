import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

/**
 * @openapi
 * components:
 *   schemas:
 *     RefreshTokenRequest:
 *       type: object
 *       required:
 *         - refreshToken
 *       properties:
 *         refreshToken:
 *           type: string
 */
export class RefreshTokenRequest {
    @IsString()
    @IsNotEmpty({ message: 'Refresh token is required' })
    @MaxLength(1024, { message: 'Refresh token is too long' })
    refreshToken!: string;
}
