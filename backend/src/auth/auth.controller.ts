import {
    Body,
    Controller,
    Cookies,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseEnumPipe,
    Post,
    Req,
    Res,
    UnauthorizedException,
    ValidationPipe,
} from '@nestjs/common';
import {
    ChangePasswordDto,
    ConfirmEmailDto,
    EmptyBodyDto,
    ForgotPasswordDto,
    ResetPasswordWithTokenDto,
    SignInDto,
    type RequestUserObject,
    type SignUpDto,
} from './dto/auth.dto.js';
import { AuthService } from './auth.service.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { SignUpValidationPipe } from './pipes/user-signup.pipe.js';
import {
    AllowUnverified,
    Public,
    RequiredUserTypes,
} from './decorators/auth.decorator.js';
import type { Request, Response } from 'express';
import { StrictValidationPipe } from '../common/pipes/strict-validation.pipe.js';
import { extractBearerToken } from './utils/jwt.js';
import { resolveLanguage } from './utils/locale.js';

@RequiredUserTypes()
@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) {}

    @Public()
    @Post('sign-in')
    @HttpCode(HttpStatus.OK)
    async signIn(
        @Body(
            new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
        )
        body: SignInDto,
        @Res({ passthrough: true }) res: Response,
    ): Promise<
        | { accessToken: string }
        | { mustChangePassword: true; changePasswordToken: string }
    > {
        const result = await this.authService.signIn(body.email, body.password);

        if (result.mustChangePassword) {
            return {
                mustChangePassword: true,
                changePasswordToken: result.changePasswordToken,
            };
        }

        const tokens = await this.authService.issueJwtTokenPair(
            result.id,
            result.userType,
        );

        this.authService.setRefreshTokenCookie(res, tokens.refreshToken);

        return { accessToken: tokens.accessToken };
    }

    @Public()
    @Post('change-password')
    @HttpCode(HttpStatus.NO_CONTENT)
    async changePassword(
        @Body(StrictValidationPipe) body: ChangePasswordDto,
        @Req() req: Request,
    ): Promise<void> {
        const token = extractBearerToken(req.headers.authorization);
        if (!token) {
            throw new UnauthorizedException();
        }

        await this.authService.changePassword(token, body.newPassword);
    }

    @Public()
    @Post('confirm-email')
    @HttpCode(HttpStatus.NO_CONTENT)
    async confirmEmail(@Body(StrictValidationPipe) body: ConfirmEmailDto) {
        await this.authService.confirmEmail(body.token);
    }

    @Public()
    @Post('forgot-password')
    @HttpCode(HttpStatus.NO_CONTENT)
    async forgotPassword(@Body(StrictValidationPipe) body: ForgotPasswordDto) {
        await this.authService.forgotPassword(body.email, body.locale ?? 'en');
    }

    @Public()
    @Post('reset-password')
    @HttpCode(HttpStatus.NO_CONTENT)
    async resetPassword(
        @Body(StrictValidationPipe) body: ResetPasswordWithTokenDto,
    ) {
        await this.authService.resetPasswordWithToken(
            body.token,
            body.newPassword,
        );
    }

    @Post('resend-confirmation')
    @HttpCode(HttpStatus.NO_CONTENT)
    @AllowUnverified()
    @RequiredUserTypes(UserType.PATIENT, UserType.COUNSELOR)
    async resendConfirmation(
        @Body(StrictValidationPipe) _body: EmptyBodyDto,
        @Req() req: Request & RequestUserObject,
    ) {
        await this.authService.resendConfirmation(
            req.user.id,
            req.user.userType,
            req.user.lang,
        );
    }

    @Public()
    @Post('sign-up/:user_type')
    async signUp(
        @Body(new SignUpValidationPipe()) body: SignUpDto,
        @Param('user_type', new ParseEnumPipe(UserType)) userType: UserType,
        @Res({ passthrough: true }) res: Response,
        @Cookies('lang') langCookie?: string,
    ): Promise<{ accessToken: string }> {
        const id = await this.authService.signUp(
            body,
            userType,
            resolveLanguage(langCookie),
        );

        const { accessToken, refreshToken } =
            await this.authService.issueJwtTokenPair(id, userType);

        this.authService.setRefreshTokenCookie(res, refreshToken);

        return { accessToken };
    }

    @Public()
    @Post('refresh')
    @HttpCode(HttpStatus.OK)
    async refreshAccessToken(
        @Body(
            new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
        )
        _body: EmptyBodyDto,
        @Res({ passthrough: true }) res: Response,
        @Cookies('refreshToken') cookieRefreshToken?: string,
    ): Promise<{ accessToken: string }> {
        if (!cookieRefreshToken) {
            throw new UnauthorizedException();
        }

        const { accessToken, refreshToken } =
            await this.authService.refreshAccessToken(cookieRefreshToken);

        this.authService.setRefreshTokenCookie(res, refreshToken);

        return { accessToken };
    }

    @Get('me')
    @HttpCode(HttpStatus.OK)
    @AllowUnverified()
    async me(@Req() req: Request & RequestUserObject) {
        return {
            id: req.user.id,
            userType: req.user.userType,
            role: req.user.role,
            permissions: req.user.permissions,
            emailVerified: await this.authService.isEmailVerified(
                req.user.id,
                req.user.userType,
            ),
        };
    }

    @Post('logout')
    @HttpCode(HttpStatus.NO_CONTENT)
    @AllowUnverified()
    async logout(
        @Body(StrictValidationPipe) _body: EmptyBodyDto,
        @Res({ passthrough: true }) res: Response,
        @Cookies('refreshToken') cookieRefreshToken?: string,
    ): Promise<void> {
        if (!cookieRefreshToken) {
            throw new UnauthorizedException();
        }

        await this.authService.logout(cookieRefreshToken);
        this.authService.clearRefreshTokenCookie(res);
    }
}
