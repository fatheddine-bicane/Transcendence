import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { CreateInternalDto } from '../../users/dto/internal-user.dto.js';
import { CreateCounselorDto } from '../../users/dto/counselor-user.dto.js';
import { CreatePatientDto } from '../../users/dto/patient-user.dto.js';
import { Record } from '@prisma/client/runtime/client';
import { UserType } from '../../users/enums/user-type.enum.js';
import { Type } from '@nestjs/common';
import type { UUID } from 'node:crypto';

export class SignInDto {
    @IsEmail()
    email: string;

    @IsString()
    @IsNotEmpty()
    password: string;
}

export class EmptyBodyDto {}

export type JWTPair = {
    accessToken: string;
    refreshToken: string;
};

export type AccessTokenPayload = {
    sub: string;
    user_type: UserType;
};

export type RefreshTokenPayload = AccessTokenPayload & {
    jti: UUID;
    family: UUID;
};

export type SignUpDto =
    CreateInternalDto | CreateCounselorDto | CreatePatientDto;

export const SIGNUP_DTO_MAP: Record<UserType, Type<SignUpDto>> = {
    [UserType.INTERNAL]: CreateInternalDto,
    [UserType.COUNSELOR]: CreateCounselorDto,
    [UserType.PATIENT]: CreatePatientDto,
};

export const SUPPORTED_LANGUAGES = ['ar', 'en', 'es', 'fr'] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export type RequestUserObject = {
    user: {
        id: number;
        userType: UserType;
        lang: SupportedLanguage;
        role: string | null;
        roleId: number | null;
        permissions: string[];
    };
};
