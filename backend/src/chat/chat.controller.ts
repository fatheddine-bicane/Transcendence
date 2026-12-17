import {
    Body,
    Controller,
    DefaultValuePipe,
    Get,
    Param,
    ParseIntPipe,
    Post,
    Query,
    Req,
} from '@nestjs/common';
import { RequiredUserTypes } from '../auth/decorators/auth.decorator.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { ChatService } from './chat.service.js';
import { Request } from 'express';
import { RequestUserObject } from '../auth/dto/auth.dto.js';
import { StrictValidationPipe } from '../common/pipes/strict-validation.pipe.js';
import { CreateMessageDto } from './dto/create-message.dto.js';

@RequiredUserTypes(UserType.PATIENT, UserType.COUNSELOR)
@Controller('appointments/:appointmentId/messages')
export class ChatController {
    constructor(private readonly chatService: ChatService) {}

    @Get()
    getMessages(
        @Req() req: Request & RequestUserObject,
        @Param('appointmentId', ParseIntPipe) appointmentId: number,
        @Query('cursor', new ParseIntPipe({ optional: true })) cursor?: number,
        @Query('limit', new DefaultValuePipe(30), ParseIntPipe) limit?: number,
    ) {
        return this.chatService.getMessages(
            req.user.id,
            appointmentId,
            cursor,
            limit,
        );
    }

    @Post()
    createMessage(
        @Req() req: Request & RequestUserObject,
        @Param('appointmentId', ParseIntPipe) appointmentId: number,
        @Body(StrictValidationPipe) dto: CreateMessageDto,
    ) {
        return this.chatService.createMessage(
            req.user.id,
            appointmentId,
            dto.content,
        );
    }
}
