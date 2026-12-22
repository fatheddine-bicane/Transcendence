import {
    IsEnum,
    IsNotEmpty,
    IsOptional,
    IsString,
    MaxLength,
    NotContains,
    ValidateIf,
} from 'class-validator';
import { Trim } from '../../common/validation/trim.decorator.js';
import { gender } from '../../generated/prisma/enums.js';

export class ProfileFieldsDto {
    @ValidateIf((_, value) => value !== undefined)
    @Trim()
    @IsString()
    @IsNotEmpty()
    @NotContains('\0')
    @MaxLength(150)
    firstName?: string;

    @ValidateIf((_, value) => value !== undefined)
    @Trim()
    @IsString()
    @IsNotEmpty()
    @NotContains('\0')
    @MaxLength(150)
    lastName?: string;

    @IsOptional()
    @Trim()
    @IsString()
    @IsNotEmpty()
    @NotContains('\0')
    @MaxLength(2000)
    bio?: string | null;

    @IsOptional()
    @IsEnum(gender)
    gender?: gender | null;
}
