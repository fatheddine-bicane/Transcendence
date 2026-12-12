import {
    IsEmail,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
    Trim,
    TrimToUndefined,
} from '../../common/validation/trim.decorator.js';

export class UpdateUserDto {
    @IsOptional()
    @Trim()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    firstName?: string;

    @IsOptional()
    @Trim()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    lastName?: string;

    @IsOptional()
    @TrimToUndefined()
    @IsEmail()
    @MaxLength(255)
    email?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    roleId?: number;
}
