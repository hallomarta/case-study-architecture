import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshTokenRequest {
    @IsString()
    @IsNotEmpty({ message: 'Refresh token is required' })
    refreshToken!: string;
}
