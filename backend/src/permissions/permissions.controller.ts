import { Controller, Get, Req } from '@nestjs/common';
import type { Request } from 'express';
import {
    RequiredPermissions,
    RequiredUserTypes,
} from '../auth/decorators/auth.decorator.js';
import { Permission, SystemRole } from '../auth/constants/permissions.js';
import type { RequestUserObject } from '../auth/dto/auth.dto.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { PermissionsService } from './permissions.service.js';

@RequiredUserTypes(UserType.INTERNAL)
@Controller('api/v1/permissions')
export class PermissionsController {
    constructor(private readonly permissionsService: PermissionsService) {}

    @Get()
    @RequiredPermissions(Permission.ROLES_READ)
    async listPermissions(@Req() req: Request & RequestUserObject) {
        const permissions = await this.permissionsService.listPermissions({
            includeAdminOnly: req.user.role === SystemRole.ADMIN,
        });
        return { permissions };
    }

    @Get('groups')
    @RequiredPermissions(Permission.ROLES_READ)
    async listPermissionGroups(@Req() req: Request & RequestUserObject) {
        const groups = await this.permissionsService.listPermissionGroups({
            includeAdminOnly: req.user.role === SystemRole.ADMIN,
        });
        return { groups };
    }
}
