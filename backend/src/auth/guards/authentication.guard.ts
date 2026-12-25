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
import {
    UNAUTHORIZED_REASON,
    withUnauthorizedReason,
} from '../../common/constants/unauthorized-reason.js';
import { markLogged } from '../../common/logger/logger.config.js';
import { RolesService } from '../../roles/roles.service.js';
import { extractBearerToken, parseUserIdFromSub } from '../utils/jwt.js';
import { Socket } from 'socket.io';
import { WsException } from '@nestjs/websockets';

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

        if (context.getType() === 'ws') {
            return this.handleWs(context);
        }
        const request = context
            .switchToHttp()
            .getRequest<Request & RequestUserObject>();

        const accessToken = extractBearerToken(request.headers.authorization);
        if (!accessToken) {
            throw withUnauthorizedReason(
                new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED),
                UNAUTHORIZED_REASON.INVALID_ACCESS_TOKEN,
            );
        }

        let userId: number;
        let userType: RequestUserObject['user']['userType'];

        try {
            const token =
                this.jwtService.verify<AccessTokenPayload>(accessToken);
            const parsedUserId = parseUserIdFromSub(token.sub);
            if (parsedUserId === undefined) {
                throw withUnauthorizedReason(
                    new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED),
                    UNAUTHORIZED_REASON.INVALID_ACCESS_TOKEN,
                );
            }
            userId = parsedUserId;
            userType = token.user_type;
        } catch (error) {
            if (error instanceof UnauthorizedException) {
                throw error;
            }
            // Expected client error (expired/invalid token) — warn, not
            // error, so it doesn't read as an incident in ELK.
            this.logger.warn({ err: error }, 'Authentication failed');
            throw markLogged(
                withUnauthorizedReason(
                    new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED),
                    UNAUTHORIZED_REASON.INVALID_ACCESS_TOKEN,
                ),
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

    private async handleWs(context: ExecutionContext): Promise<boolean> {
        const client = context.switchToWs().getClient<Socket>();
        await this.authenticateSocket(client);
        return true;
    }

    async authenticateSocket(client: Socket): Promise<void> {
        const authHeader = client.handshake.headers?.authorization;
        const handshakeToken = client.handshake.auth?.token;

        const accessToken =
            (typeof handshakeToken === 'string'
                ? handshakeToken.replace(/^Bearer\s+/i, '')
                : undefined) ?? extractBearerToken(authHeader);
        if (!accessToken) {
            throw new WsException(ERROR_MESSAGES.AUTH.UNAUTHORIZED);
        }
        let userId: number;
        let userType: RequestUserObject['user']['userType'];

        try {
            const token =
                this.jwtService.verify<AccessTokenPayload>(accessToken);
            const parsedUserId = parseUserIdFromSub(token.sub);
            if (parsedUserId === undefined) {
                throw new WsException(ERROR_MESSAGES.AUTH.UNAUTHORIZED);
            }
            userId = parsedUserId;
            userType = token.user_type;
        } catch (error) {
            if (error instanceof WsException) {
                throw error;
            }
            this.logger.warn({ err: error }, 'Websocket authentication failed');
            throw markLogged(new WsException(ERROR_MESSAGES.AUTH.UNAUTHORIZED));
        }
        const userRole = await this.roles.getUserRole(userId);
        const rawLang: unknown = client.handshake.headers?.['accept-language'];
        client.data.user = {
            id: userId,
            userType,
            lang: this.isSupportedLanguage(rawLang)
                ? rawLang
                : DEFAULT_LANGUAGE,
            role: userRole.role,
            roleId: userRole.roleId,
            Permissions: userRole.permissions,
        };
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
