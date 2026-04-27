import {
    IsOptional,
    IsString,
    IsNotEmpty,
    ValidateIf,
    MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

/**
 * @openapi
 * components:
 *   schemas:
 *     UpdateProfileRequest:
 *       type: object
 *       properties:
 *         firstName:
 *           type: string
 *         lastName:
 *           type: string
 */
export class UpdateProfileRequest {
    @IsOptional()
    @MaxLength(100, { message: 'First name must not exceed 100 characters' })
    @IsString({ message: 'firstName must be a non-empty string' })
    @IsNotEmpty({ message: 'firstName must be a non-empty string' })
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value
    )
    firstName?: string;

    @IsOptional()
    @MaxLength(100, { message: 'Last name must not exceed 100 characters' })
    @IsString({ message: 'lastName must be a non-empty string' })
    @IsNotEmpty({ message: 'lastName must be a non-empty string' })
    @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value
    )
    lastName?: string;

    @ValidateIf(o => o.firstName === undefined && o.lastName === undefined)
    @IsNotEmpty({
        message: 'At least one of firstName or lastName must be provided',
    })
    protected readonly _atLeastOneField?: string;
}
