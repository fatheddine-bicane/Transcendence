import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module.js';
import { RolesModule } from '../roles/roles.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

@Module({
    imports: [RolesModule, MailModule],
    controllers: [AuthController],
    providers: [AuthService],
    exports: [AuthService, RolesModule],
})
export class AuthModule {}
