import { Module } from '@nestjs/common';
import { RolesModule } from '../roles/roles.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { RolesCacheService } from './roles-cache/roles-cache.service.js';

@Module({
    imports: [RolesModule],
    controllers: [AuthController],
    providers: [AuthService, RolesCacheService],
    exports: [AuthService, RolesCacheService],
})
export class AuthModule {}
