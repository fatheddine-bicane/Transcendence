import {
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Injectable,
    Logger,
    UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
    ALLOW_UNVERIFIED_KEY,
    PUBLIC_ROUTE_KEY,
} from '../decorators/auth.decorator.js';
import type { Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import {
    type AccessTokenPayload,
    type RequestUserObject,
} from '../dto/auth.dto.js';
import { ERROR_MESSAGES } from '../../common/constants/error-messages.js';
import { markLogged } from '../../common/logger/logger.config.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RolesService } from '../../roles/roles.service.js';
import { UserType } from '../../users/enums/user-type.enum.js';
import { extractBearerToken, parseUserIdFromSub } from '../utils/jwt.js';
import { resolveLanguage } from '../utils/locale.js';

@Injectable()
export class AuthenticationGuard implements CanActivate {
    private readonly logger = new Logger(AuthenticationGuard.name);

    constructor(
        private readonly reflector: Reflector,
        private readonly jwtService: JwtService,
        private readonly roles: RolesService,
        private readonly prisma: PrismaService,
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

        const accessToken = extractBearerToken(request.headers.authorization);
        if (!accessToken) {
            throw new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED);
        }

        let userId: number;
        let userType: RequestUserObject['user']['userType'];

        try {
            const token =
                this.jwtService.verify<AccessTokenPayload>(accessToken);
            const parsedUserId = parseUserIdFromSub(token.sub);
            if (parsedUserId === undefined) {
                throw new UnauthorizedException(
                    ERROR_MESSAGES.AUTH.UNAUTHORIZED,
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
                new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED),
            );
        }

        if (userType === UserType.PATIENT || userType === UserType.COUNSELOR) {
            const allowUnverified = this.reflector.getAllAndOverride(
                ALLOW_UNVERIFIED_KEY,
                [context.getHandler(), context.getClass()],
            );

            if (!allowUnverified) {
                const emailVerified = await this.isEmailVerified(userId);
                if (!emailVerified) {
                    throw new ForbiddenException(
                        ERROR_MESSAGES.AUTH.EMAIL_UNVERIFIED,
                    );
                }
            }
        }

        const userRole = await this.roles.getUserRole(userId);

        request['user'] = {
            id: userId,
            userType,
            lang: resolveLanguage(request.cookies?.lang),
            role: userRole.role,
            roleId: userRole.roleId,
            permissions: userRole.permissions,
        };
        return true;
    }

    private async isEmailVerified(userId: number): Promise<boolean> {
        const userRow = await this.prisma.users.findUnique({
            where: { id: userId },
            select: { email_verified_at: true },
        });
        if (!userRow) {
            throw new UnauthorizedException(ERROR_MESSAGES.AUTH.UNAUTHORIZED);
        }
        return userRow.email_verified_at !== null;
    }
}
