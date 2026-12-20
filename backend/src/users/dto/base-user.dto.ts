import {
    IsEmail,
    IsNotEmpty,
    IsOptional,
    IsString,
    Matches,
    MaxLength,
} from 'class-validator';
import { IsStrongPassword } from '../../common/validation/password.decorators.js';
import { Trim } from '../../common/validation/trim.decorator.js';

const MOROCCO_PHONE_PATTERN = /^0?[5-7]\d{8}$/;

export class CreateUserDto {
    @IsString()
    @IsNotEmpty()
    firstName: string;

    @IsString()
    @IsNotEmpty()
    lastName: string;

    @IsEmail()
    email: string;

    @IsStrongPassword()
    password: string;

    @Trim()
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @Matches(MOROCCO_PHONE_PATTERN, {
        message: 'phone must be a valid Moroccan mobile number',
    })
    phone?: string;

    @Trim()
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    city?: string;
}
