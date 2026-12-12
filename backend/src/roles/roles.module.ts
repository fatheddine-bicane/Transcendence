import { Module } from '@nestjs/common';
import { RolesCacheService } from '../auth/roles-cache/roles-cache.service.js';
import { RolesController } from './roles.controller.js';
import { RolesService } from './roles.service.js';

@Module({
    controllers: [RolesController],
    providers: [RolesService, RolesCacheService],
    exports: [RolesService, RolesCacheService],
})
export class RolesModule {}
