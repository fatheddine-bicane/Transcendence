import {
    ArrayUnique,
    IsArray,
    IsNotEmpty,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';
import {
    Trim,
    TrimEach,
    TrimToUndefined,
} from '../../common/validation/trim.decorator.js';

export class UpdateRoleDto {
    @IsOptional()
    @Trim()
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    name?: string;

    @IsOptional()
    @TrimToUndefined()
    @IsString()
    @MaxLength(255)
    description?: string;

    @IsOptional()
    @TrimEach()
    @IsArray()
    @ArrayUnique()
    @IsString({ each: true })
    @IsNotEmpty({ each: true })
    @MaxLength(100, { each: true })
    permissionKeys?: string[];
}
