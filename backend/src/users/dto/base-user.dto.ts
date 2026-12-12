import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';
import { IsStrongPassword } from '../../common/validation/password.decorators.js';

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
}

export class UpdateUserDto extends PartialType(CreateUserDto) {}
