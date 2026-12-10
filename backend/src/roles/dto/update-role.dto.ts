import {
    ArrayUnique,
    IsArray,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';

export class UpdateRoleDto {
    @IsOptional()
    @IsString()
    @MaxLength(100)
    name?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    description?: string;

    @IsOptional()
    @IsArray()
    @ArrayUnique()
    @IsString({ each: true })
    permissionKeys?: string[];
}
