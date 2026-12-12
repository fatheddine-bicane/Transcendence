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
    EmptyBodyDto,
    SignInDto,
    type RequestUserObject,
    type SignUpDto,
} from './dto/auth.dto.js';
import { AuthService } from './auth.service.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { SignUpValidationPipe } from './pipes/user-signup.pipe.js';
import { Public, RequiredUserTypes } from './decorators/auth.decorator.js';
import type { Request, Response } from 'express';
import { StrictValidationPipe } from '../common/pipes/strict-validation.pipe.js';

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
    ): Promise<{ accessToken: string }> {
        const { id, userType } = await this.authService.signIn(
            body.email,
            body.password,
        );

        const { accessToken, refreshToken } =
            await this.authService.issueJwtTokenPair(id, userType);

        this.authService.setRefreshTokenCookie(res, refreshToken);

        return { accessToken };
    }

    @Public()
    @Post('sign-up/:user_type')
    async signUp(
        @Body(new SignUpValidationPipe()) body: SignUpDto,
        @Param('user_type', new ParseEnumPipe(UserType)) userType: UserType,
        @Res({ passthrough: true }) res: Response,
    ): Promise<{ accessToken: string }> {
        const id = await this.authService.signUp(body, userType);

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
    me(@Req() req: Request & RequestUserObject) {
        return {
            id: req.user.id,
            userType: req.user.userType,
            role: req.user.role,
            permissions: req.user.permissions,
        };
    }

    @Post('logout')
    @HttpCode(HttpStatus.NO_CONTENT)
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
