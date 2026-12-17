import { Type } from 'class-transformer';
import {
    IsEnum,
    IsInt,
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
import { UserType } from '../enums/user-type.enum.js';
import { SortOrder, UserSortBy } from '../enums/user-sort.enum.js';

export class ListUsersQueryDto {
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
    @IsEnum(UserType)
    userType?: UserType;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    roleId?: number;

    @IsOptional()
    @IsEnum(UserSortBy)
    sortBy?: UserSortBy = UserSortBy.NAME;

    @IsOptional()
    @IsEnum(SortOrder)
    sortOrder?: SortOrder = SortOrder.ASC;
}
