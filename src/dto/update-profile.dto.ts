import { IsOptional, IsString, MinLength, MaxLength } from 'class-validator';

export class UpdateProfileDto {
    @IsOptional()
    @IsString()
    @MinLength(1, { message: 'First name cannot be empty' })
    @MaxLength(100, { message: 'First name must be at most 100 characters' })
    firstName?: string;

    @IsOptional()
    @IsString()
    @MinLength(1, { message: 'Last name cannot be empty' })
    @MaxLength(100, { message: 'Last name must be at most 100 characters' })
    lastName?: string;
}
