import { PartialType } from '@nestjs/mapped-types';
import { CreateUserDto } from './base-user.dto.js';
import { UserType } from '../enums/user-type.enum.js';
import { Allow, IsEnum, IsOptional } from 'class-validator';
import { gender } from '../../generated/prisma/enums.js';

export class CreateCounselorDto extends CreateUserDto {
    @IsOptional()
    @IsEnum(gender)
    gender?: gender;

    @Allow()
    type: [UserType.COUNSELOR];
}

export class UpdateCounselorDto extends PartialType(CreateCounselorDto) {}
