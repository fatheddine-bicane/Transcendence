import { Controller, Get } from '@nestjs/common';
import {
    RequiredPermissions,
    RequiredUserTypes,
} from '../auth/decorators/auth.decorator.js';
import { Permission } from '../auth/constants/permissions.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { PermissionsService } from './permissions.service.js';

@RequiredUserTypes(UserType.INTERNAL)
@Controller('api/v1/permissions')
export class PermissionsController {
    constructor(private readonly permissionsService: PermissionsService) {}

    @Get()
    @RequiredPermissions(Permission.ROLES_READ)
    async listPermissions() {
        const permissions = await this.permissionsService.listPermissions();
        return { permissions };
    }

    @Get('groups')
    @RequiredPermissions(Permission.ROLES_READ)
    async listPermissionGroups() {
        const groups = await this.permissionsService.listPermissionGroups();
        return { groups };
    }
}
