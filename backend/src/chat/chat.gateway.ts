import {
    ConnectedSocket,
    MessageBody,
    OnGatewayConnection,
    SubscribeMessage,
    WebSocketGateway,
    WebSocketServer,
    WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service.js';
import { JwtService } from '@nestjs/jwt';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { HttpException, Logger } from '@nestjs/common';
import {
    Public,
    RequiredUserTypes,
} from '../auth/decorators/auth.decorator.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { AuthenticationGuard } from '../auth/guards/authentication.guard.js';
import { markLogged } from '../common/logger/logger.config.js';

const allowedOrigins = (
    process.env.CORS_ORIGINS ?? 'http://localhost:3001,http://localhost:3002'
)
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

@WebSocketGateway({
    namespace: '/chat',
    cors: { origin: allowedOrigins, credentials: true },
})
@RequiredUserTypes(UserType.PATIENT, UserType.COUNSELOR)
export class ChatGateway implements OnGatewayConnection {
    private readonly logger = new Logger(ChatGateway.name);
    @WebSocketServer()
    server: Server;

    constructor(
        private readonly authGuard: AuthenticationGuard,
        private readonly chatService: ChatService,
    ) {}

    async handleConnection(client: Socket) {
        try {
            await this.authGuard.authenticateSocket(client);
        } catch (error) {
            if (error instanceof WsException) {
                client.emit('error', { message: error.getError() });
            } else {
                this.logger.error(
                    { err: error },
                    'Unexpected error during Websocket connection',
                );
                client.emit('error', {
                    message: ERROR_MESSAGES.SERVER.INTERNAL_ERROR,
                });
            }
            client.disconnect();
        }
    }

    @SubscribeMessage('joinSession')
    async handleJoinSession(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: { appointmentId: number },
    ) {
        const userId: number | undefined = client.data.user?.id;
        if (!userId) {
            throw new WsException(ERROR_MESSAGES.CHAT.UNAUTHORIZED);
        }
        try {
            await this.chatService.validateAccess(
                userId,
                Number(payload.appointmentId),
                false,
            );
            await client.join(`appointment:${payload.appointmentId}`);
            return { joined: true, appointmentId: payload.appointmentId };
        } catch (err) {
            if (err instanceof HttpException) {
                throw new WsException(err.getResponse());
            }
            throw new WsException(ERROR_MESSAGES.SERVER.INTERNAL_ERROR);
        }
    }

    @SubscribeMessage('sendMessage')
    async handleSendMessage(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: { appointmentId: number; content: string },
    ) {
        const userId: number | undefined = client.data.user?.id;
        if (!userId) {
            throw new WsException(ERROR_MESSAGES.CHAT.UNAUTHORIZED);
        }
        if (!payload?.content?.trim()) {
            throw new WsException(ERROR_MESSAGES.CHAT.EMPTY_MESSAGE);
        }
        try {
            const message = await this.chatService.createMessage(
                userId,
                Number(payload.appointmentId),
                payload.content,
            );
            this.server
                .to(`appointment:${payload.appointmentId}`)
                .emit('newMessage', message);
            return message;
        } catch (err) {
            if (err instanceof HttpException) {
                throw new WsException(err.getResponse());
            }
            throw new WsException(ERROR_MESSAGES.SERVER.INTERNAL_ERROR);
        }
    }
}
