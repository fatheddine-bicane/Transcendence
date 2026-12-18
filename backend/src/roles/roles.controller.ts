import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Query,
    ValidationPipe,
} from '@nestjs/common';
import {
    RequiredPermissions,
    RequiredUserTypes,
} from '../auth/decorators/auth.decorator.js';
import { Permission } from '../auth/constants/permissions.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { TransformValidationPipe } from '../common/pipes/strict-validation.pipe.js';
import { CreateRoleDto } from './dto/create-role.dto.js';
import { ListRolesQueryDto } from './dto/list-roles-query.dto.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';
import { RolesService } from './roles.service.js';

@RequiredUserTypes(UserType.INTERNAL)
@Controller('api/v1/roles')
export class RolesController {
    constructor(private readonly rolesService: RolesService) {}

    @Get()
    @RequiredPermissions(Permission.ROLES_READ)
    async listRoles(
        @Query(
            new ValidationPipe({
                whitelist: true,
                forbidNonWhitelisted: true,
                transform: true,
            }),
        )
        query: ListRolesQueryDto,
    ) {
        return this.rolesService.listRoles(query);
    }

    @Get(':id')
    @RequiredPermissions(Permission.ROLES_READ)
    async getRole(@Param('id', ParseIntPipe) id: number) {
        const role = await this.rolesService.getRole(id);
        return { role };
    }

    @Post()
    @RequiredPermissions(Permission.ROLES_CREATE)
    async createRole(@Body(TransformValidationPipe) body: CreateRoleDto) {
        const role = await this.rolesService.createRole(body);
        return { role };
    }

    @Patch(':id')
    @RequiredPermissions(Permission.ROLES_UPDATE)
    async updateRole(
        @Param('id', ParseIntPipe) id: number,
        @Body(TransformValidationPipe) body: UpdateRoleDto,
    ) {
        const role = await this.rolesService.updateRole(id, body);
        return { role };
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @RequiredPermissions(Permission.ROLES_DELETE)
    async deleteRole(@Param('id', ParseIntPipe) id: number) {
        await this.rolesService.deleteRole(id);
    }
}
