import { Module } from '@nestjs/common';
import { RolesModule } from '../roles/roles.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

@Module({
    imports: [RolesModule],
    controllers: [AuthController],
    providers: [AuthService],
    exports: [AuthService, RolesModule],
})
export class AuthModule {}
