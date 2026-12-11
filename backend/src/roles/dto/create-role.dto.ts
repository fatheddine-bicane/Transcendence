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

export class CreateRoleDto {
    @Trim()
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    name: string;

    @TrimToUndefined()
    @IsOptional()
    @IsString()
    @MaxLength(255)
    description?: string;

    @TrimEach()
    @IsArray()
    @ArrayUnique()
    @IsString({ each: true })
    @IsNotEmpty({ each: true })
    @MaxLength(100, { each: true })
    permissionKeys: string[];
}
