import { PartialType } from '@nestjs/mapped-types';
import {
    ArrayNotEmpty,
    ArrayUnique,
    Equals,
    IsArray,
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsPositive,
    IsString,
    Max,
    MaxLength,
    Min,
} from 'class-validator';
import { Trim } from '../../common/validation/trim.decorator.js';

class ApplicationFieldsDto {
    @Trim()
    @IsString()
    @IsNotEmpty()
    @MaxLength(300)
    legalFullName: string;

    @Trim()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    professionalTitle: string;

    @Trim()
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    licenseNumber: string;

    @Trim()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    city: string;

    @IsArray()
    @ArrayNotEmpty()
    @ArrayUnique()
    @IsInt({ each: true })
    @IsPositive({ each: true })
    @Max(2_147_483_647, { each: true })
    specialtyIds: number[];

    @Trim()
    @IsString()
    otherSpecialties: string;

    @IsArray()
    @ArrayNotEmpty()
    @ArrayUnique()
    @IsInt({ each: true })
    @IsPositive({ each: true })
    @Max(2_147_483_647, { each: true })
    languageIds: number[];

    @IsNumber({ maxDecimalPlaces: 2 })
    @IsPositive()
    @Max(99_999_999.99)
    price: number;

    @IsInt()
    @Min(0)
    @Max(2_147_483_647)
    expYears: number;
}

// Omitted fields come from the saved profile. Validate completeness after merging.
export class ApplicationChangesDto extends PartialType(ApplicationFieldsDto, {
    skipNullProperties: false,
}) {}

export class SubmitCounselorDto extends ApplicationChangesDto {
    @Equals(true)
    credentialsConfirmed: boolean;

    @Equals(true)
    privacyPolicyAccepted: boolean;
}
