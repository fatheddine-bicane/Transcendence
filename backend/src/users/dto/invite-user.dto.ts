import {
    IsEmail,
    IsInt,
    IsNotEmpty,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Trim } from '../../common/validation/trim.decorator.js';

export class InviteUserDto {
    @Trim()
    @IsEmail()
    @MaxLength(255)
    email: string;

    @Trim()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    firstName: string;

    @Trim()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    lastName: string;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    roleId: number;
}
