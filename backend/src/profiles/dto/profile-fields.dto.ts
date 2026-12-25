import { applyDecorators } from '@nestjs/common';
import { PickType } from '@nestjs/mapped-types';
import { ApplicationChangesDto } from '../../approved/dto/submit-counselor.dto.js';
import {
    IsEnum,
    IsNotEmpty,
    IsOptional,
    IsString,
    MaxLength,
    Matches,
    NotContains,
    ValidateIf,
} from 'class-validator';
import { Trim } from '../../common/validation/trim.decorator.js';
import { gender } from '../../generated/prisma/enums.js';

function ProfileText() {
    return applyDecorators(
        ValidateIf((_, value) => value !== undefined),
        Trim(),
        IsString(),
        IsNotEmpty(),
        NotContains('\0'),
        MaxLength(150),
    );
}

export class ProfileFieldsDto extends PickType(ApplicationChangesDto, [
    'price',
    'languageIds',
] as const) {
    @ProfileText()
    professionalTitle?: string;

    @ProfileText()
    @Matches(/^0?[5-7]\d{8}$/)
    phone?: string;

    @ProfileText()
    city?: string;

    @ProfileText()
    firstName?: string;

    @ProfileText()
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
