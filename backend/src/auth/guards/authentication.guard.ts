import {
    CanActivate,
    ExecutionContext,
    Injectable,
    Logger,
    UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PUBLIC_ROUTE_KEY } from '../decorators/auth.decorator.js';
import type { Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import {
    RequestUserObject,
    SUPPORTED_LANGUAGES,
    type SupportedLanguage,
} from '../dto/auth.dto.js';
import { markLogged } from '../../common/logger/logger.config.js';

const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

@Injectable()
export class AuthenticationGuard implements CanActivate {
    private readonly logger = new Logger(AuthenticationGuard.name);

    constructor(
        private readonly reflector: Reflector,
        private readonly jwtService: JwtService,
    ) {}

    canActivate(context: ExecutionContext): boolean {
        const request = context
            .switchToHttp()
            .getRequest<Request & RequestUserObject>();


        const isPublicRoute = this.reflector.getAllAndOverride(
            PUBLIC_ROUTE_KEY,
            [context.getHandler(), context.getClass()],
        );
        if (isPublicRoute) return true;

        const authHeader = request.headers.authorization;
        if (!authHeader) {
            throw new UnauthorizedException();
        }

        const [type, accessToken] = authHeader.split(' ');
        if (type !== 'Bearer' || !accessToken) {
            throw new UnauthorizedException();
        }

        try {
            const token = this.jwtService.verify(accessToken);
            const userId = Number(token.sub);
            if (!Number.isInteger(userId)) {
                throw new UnauthorizedException();
            }
            //insert minimal user object into the request
            request['user'] = {
                id: userId,
                userType: token.user_type,
                lang: this.resolveLanguage(request)
            };
            return true;
        } catch (error) {
            // Expected client error (expired/invalid token) — warn, not
            // error, so it doesn't read as an incident in ELK.
            this.logger.warn({ err: error }, 'Authentication failed');

            throw markLogged(new UnauthorizedException());
        }
    }

    private resolveLanguage(request: Request): SupportedLanguage {
        const rawLang: unknown = request.cookies?.lang;
        return this.isSupportedLanguage(rawLang) ? rawLang : DEFAULT_LANGUAGE;
    }

    private isSupportedLanguage(value: unknown): value is SupportedLanguage {
        return (
            typeof value === 'string' &&
            (SUPPORTED_LANGUAGES as readonly string[]).includes(value)
        );
    }
}
