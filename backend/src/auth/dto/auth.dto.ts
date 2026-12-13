import {
    IsEmail,
    IsIn,
    IsNotEmpty,
    IsOptional,
    IsString,
} from 'class-validator';
import { CreateInternalDto } from '../../users/dto/internal-user.dto.js';
import { CreateCounselorDto } from '../../users/dto/counselor-user.dto.js';
import { CreatePatientDto } from '../../users/dto/patient-user.dto.js';
import { Record } from '@prisma/client/runtime/client';
import { UserType } from '../../users/enums/user-type.enum.js';
import { Type } from '@nestjs/common';
import type { UUID } from 'node:crypto';
import { IsStrongPassword } from '../../common/validation/password.decorators.js';
import {
    SUPPORTED_LANGUAGES,
    type SupportedLanguage,
} from '../utils/locale.js';

export const PASSWORD_CHANGE_PURPOSE = 'password_change' as const;

export class SignInDto {
    @IsEmail()
    email: string;

    @IsString()
    @IsNotEmpty()
    password: string;
}

export class ChangePasswordDto {
    @IsStrongPassword()
    newPassword: string;
}

export class ConfirmEmailDto {
    @IsString()
    @IsNotEmpty()
    token: string;
}

export class ForgotPasswordDto {
    @IsEmail()
    email: string;

    @IsOptional()
    @IsIn(SUPPORTED_LANGUAGES)
    locale?: SupportedLanguage;
}

export class ResetPasswordWithTokenDto {
    @IsString()
    @IsNotEmpty()
    token: string;

    @IsStrongPassword()
    newPassword: string;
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

export type PasswordChangeTokenPayload = {
    sub: string;
    purpose: typeof PASSWORD_CHANGE_PURPOSE;
};

export type RefreshTokenPayload = AccessTokenPayload & {
    jti: UUID;
    family: UUID;
};

export type SignInSessionResult = {
    mustChangePassword?: false;
    id: number;
    userType: UserType;
};

export type SignInPasswordChangeResult = {
    mustChangePassword: true;
    changePasswordToken: string;
};

export type SignInResult = SignInSessionResult | SignInPasswordChangeResult;

export type SignUpDto =
    CreateInternalDto | CreateCounselorDto | CreatePatientDto;

export const SIGNUP_DTO_MAP: Record<UserType, Type<SignUpDto>> = {
    [UserType.INTERNAL]: CreateInternalDto,
    [UserType.COUNSELOR]: CreateCounselorDto,
    [UserType.PATIENT]: CreatePatientDto,
};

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
