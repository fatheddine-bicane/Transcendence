import { Module } from '@nestjs/common';
import { ChatService } from './chat.service.js';
import { ChatController } from './chat.controller.js';
import { ChatGateway } from './chat.gateway.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
    imports: [AuthModule],
    providers: [ChatService, ChatGateway],
    controllers: [ChatController],
})
export class ChatModule {}
