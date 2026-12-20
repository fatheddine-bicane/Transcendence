import { Module } from '@nestjs/common';
import { RolesModule } from '../roles/roles.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthenticationGuard } from './guards/authentication.guard.js';

@Module({
    imports: [RolesModule],
    controllers: [AuthController],
    providers: [AuthService, AuthenticationGuard],
    exports: [AuthService, RolesModule, AuthenticationGuard],
})
export class AuthModule {}
