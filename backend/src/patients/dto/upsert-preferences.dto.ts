import {
    ArrayUnique,
    IsArray,
    IsEnum,
    IsInt,
    IsNumber,
    IsOptional,
    IsPositive,
    Max,
} from 'class-validator';
import { gender } from '../../generated/prisma/enums.js';

export class UpsertPreferencesDto {
    @IsInt()
    @IsPositive()
    @Max(2_147_483_647)
    primaryConcernId: number;

    @IsOptional()
    @IsEnum(gender)
    preferredGender?: gender | null;

    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })
    @IsPositive()
    @Max(99_999_999.99)
    maxBudget?: number | null;

    @IsArray()
    @ArrayUnique()
    @IsInt({ each: true })
    @IsPositive({ each: true })
    @Max(2_147_483_647, { each: true })
    languageIds: number[];
}
