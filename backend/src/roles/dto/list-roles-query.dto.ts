import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import {
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE,
} from '../../common/pagination/resolve-pagination.js';

export class ListRolesQueryDto {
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
}
