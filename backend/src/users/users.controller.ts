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
    Req,
    ValidationPipe,
} from '@nestjs/common';
import type { Request } from 'express';
import {
    RequiredPermissions,
    RequiredUserTypes,
} from '../auth/decorators/auth.decorator.js';
import { Permission } from '../auth/constants/permissions.js';
import type { RequestUserObject } from '../auth/dto/auth.dto.js';
import { TransformValidationPipe } from '../common/pipes/strict-validation.pipe.js';
import { InviteUserDto } from './dto/invite-user.dto.js';
import { ListUsersQueryDto } from './dto/list-users-query.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UserType } from './enums/user-type.enum.js';
import { UsersService } from './users.service.js';

@RequiredUserTypes(UserType.INTERNAL)
@Controller('api/v1/users')
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @Post('invite')
    @RequiredPermissions(Permission.USERS_INVITE)
    async invite(@Body(TransformValidationPipe) body: InviteUserDto) {
        const user = await this.usersService.invite(body);
        return { user };
    }

    @Get()
    @RequiredPermissions(Permission.USERS_READ)
    async listUsers(
        @Query(
            new ValidationPipe({
                whitelist: true,
                forbidNonWhitelisted: true,
                transform: true,
            }),
        )
        query: ListUsersQueryDto,
    ) {
        return this.usersService.listUsers(query);
    }

    @Get(':id')
    @RequiredPermissions(Permission.USERS_READ)
    async getUser(@Param('id', ParseIntPipe) id: number) {
        const user = await this.usersService.getUser(id);
        return { user };
    }

    @Post(':id/resend-invite')
    @RequiredPermissions(Permission.USERS_INVITE)
    async resendInvite(@Param('id', ParseIntPipe) id: number) {
        const user = await this.usersService.resendInvite(id);
        return { user };
    }

    @Patch(':id')
    @RequiredPermissions(Permission.USERS_UPDATE)
    async updateUser(
        @Param('id', ParseIntPipe) id: number,
        @Body(TransformValidationPipe) body: UpdateUserDto,
        @Req() req: Request & RequestUserObject,
    ) {
        const user = await this.usersService.updateUser(body, id, req.user.id);
        return { user };
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @RequiredPermissions(Permission.USERS_DELETE)
    async deleteUser(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: Request & RequestUserObject,
    ) {
        await this.usersService.deleteUser(id, req.user.id);
    }
}
