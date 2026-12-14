import { Type } from 'class-transformer';
import {
    IsEnum,
    IsInt,
    IsNumber,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
} from 'class-validator';
import {
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE,
} from '../../common/pagination/resolve-pagination.js';
import { Trim } from '../../common/validation/trim.decorator.js';
import { CounselorSortBy, SortOrder } from '../enums/counselor-sort.enum.js';

export class ListCounselorsQueryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page?: number = 1;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(MAX_PAGE_SIZE)
    pageSize?: number = DEFAULT_PAGE_SIZE;

    @IsOptional()
    @Trim()
    @IsString()
    @MaxLength(100)
    q?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    specialtyId?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    languageId?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    minPrice?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    maxPrice?: number;

    @IsOptional()
    @IsEnum(CounselorSortBy)
    sortBy?: CounselorSortBy = CounselorSortBy.NAME;

    @IsOptional()
    @IsEnum(SortOrder)
    sortOrder?: SortOrder = SortOrder.ASC;
}
