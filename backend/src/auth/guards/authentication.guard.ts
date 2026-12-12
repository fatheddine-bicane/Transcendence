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
    SUPPORTED_LANGUAGES,
    type AccessTokenPayload,
    type RequestUserObject,
    type SupportedLanguage,
} from '../dto/auth.dto.js';
import { ERROR_MESSAGES } from '../../common/constants/error-messages.js';
import { markLogged } from '../../common/logger/logger.config.js';
import { RolesService } from '../../roles/roles.service.js';

const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

@Injectable()
export class AuthenticationGuard implements CanActivate {
    private readonly logger = new Logger(AuthenticationGuard.name);

    constructor(
        private readonly reflector: Reflector,
        private readonly jwtService: JwtService,
        private readonly roles: RolesService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const isPublicRoute = this.reflector.getAllAndOverride(
            PUBLIC_ROUTE_KEY,
            [context.getHandler(), context.getClass()],
        );
        if (isPublicRoute) return true;

        const request = context
            .switchToHttp()
            .getRequest<Request & RequestUserObject>();

        const authHeader = request.headers.authorization;
        if (!authHeader) {
            throw new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED);
        }

        const [type, accessToken] = authHeader.split(' ');
        if (type !== 'Bearer' || !accessToken) {
            throw new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED);
        }

        let userId: number;
        let userType: RequestUserObject['user']['userType'];

        try {
            const token =
                this.jwtService.verify<AccessTokenPayload>(accessToken);
            userId = Number(token.sub);
            if (!Number.isInteger(userId)) {
                throw new UnauthorizedException(
                    ERROR_MESSAGES.AUTH.UNAUTHORIZED,
                );
            }
            userType = token.user_type;
        } catch (error) {
            if (error instanceof UnauthorizedException) {
                throw error;
            }
            // Expected client error (expired/invalid token) — warn, not
            // error, so it doesn't read as an incident in ELK.
            this.logger.warn({ err: error }, 'Authentication failed');
            throw markLogged(
                new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED),
            );
        }

        const userRole = await this.roles.getUserRole(userId);
        request['user'] = {
            id: userId,
            userType,
            lang: this.resolveLanguage(request),
            role: userRole.role,
            roleId: userRole.roleId,
            permissions: userRole.permissions,
        };
        return true;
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
