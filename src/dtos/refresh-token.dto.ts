import { IsNotEmpty, IsString } from 'class-validator';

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
        refreshToken!: string;
}
