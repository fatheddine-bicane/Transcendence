import { PartialType } from '@nestjs/mapped-types';
import { CreateUserDto } from './base-user.dto.js';
import { UserType } from '../enums/user-type.enum.js';
import { Allow, IsEnum } from 'class-validator';
import { gender } from '../../generated/prisma/enums.js';

export class CreatePatientDto extends CreateUserDto {
    @IsEnum(gender)
    gender: gender;

    @Allow()
    type: [UserType.PATIENT];
}

export class UpdatePatientDto extends PartialType(CreatePatientDto) {}
