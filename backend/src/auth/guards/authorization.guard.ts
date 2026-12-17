import {
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Injectable,
} from '@nestjs/common';
import {
    PERMISSIONS_KEY,
    USER_TYPE_KEY,
} from '../decorators/auth.decorator.js';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { RequestUserObject } from '../dto/auth.dto.js';
import { UserType } from '../../users/enums/user-type.enum.js';
import type { PermissionKey } from '../constants/permissions.js';
import { ERROR_MESSAGES } from '../../common/constants/error-messages.js';

@Injectable()
export class AuthorizationGuard implements CanActivate {
    constructor(private readonly reflector: Reflector) {}

    canActivate(context: ExecutionContext): boolean {
        const allowedUserTypes: UserType[] | undefined =
            this.reflector.getAllAndOverride(USER_TYPE_KEY, [
                context.getHandler(),
                context.getClass(),
            ]);

        // no decorator used
        if (!allowedUserTypes) {
            throw new ForbiddenException(ERROR_MESSAGES.AUTH.FORBIDDEN);
        }

        const request = context
            .switchToHttp()
            .getRequest<Request & RequestUserObject>();

        // decorator used empty means all users are allowed
        if (
            allowedUserTypes.length > 0 &&
            !allowedUserTypes.includes(request.user.userType)
        ) {
            throw new ForbiddenException(ERROR_MESSAGES.AUTH.FORBIDDEN);
        }

        const requiredPermissions: PermissionKey[] | undefined =
            this.reflector.getAllAndOverride(PERMISSIONS_KEY, [
                context.getHandler(),
                context.getClass(),
            ]);

        if (requiredPermissions && requiredPermissions.length > 0) {
            const granted = new Set(request.user.permissions);
            const missing = requiredPermissions.some((p) => !granted.has(p));
            if (missing) {
                throw new ForbiddenException(ERROR_MESSAGES.AUTH.FORBIDDEN);
            }
        }

        return true;
    }
}
