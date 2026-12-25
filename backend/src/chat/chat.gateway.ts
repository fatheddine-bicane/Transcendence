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
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { HttpException, Logger } from '@nestjs/common';
import { RequiredUserTypes } from '../auth/decorators/auth.decorator.js';
import { UserType } from '../users/enums/user-type.enum.js';
import { AuthenticationGuard } from '../auth/guards/authentication.guard.js';
import { RedisService } from '../redis/redis.service.js';

const allowedOrigins = (
    process.env.CORS_ORIGINS ?? 'http://localhost:3001,http://localhost:3002'
)
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

const presenceKey = (userId: number) => `presence:user:${userId}`;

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
        private readonly redis: RedisService,
    ) {}

    private async isUserOnline(userId: number): Promise<boolean> {
        try {
            const members = await this.redis.smembers(presenceKey(userId));
            return members.length > 0;
        } catch (error) {
            this.logger.warn({ err: error, userId }, 'Presence check failed');
            return false;
        }
    }

    async handleConnection(client: Socket) {
        try {
            await this.authGuard.authenticateSocket(client);
            const userId: number | undefined = client.data.user?.id;
            if (userId) {
                try {
                    await this.redis.sadd(presenceKey(userId), client.id);
                } catch (error) {
                    this.logger.warn(
                        { err: error, userId },
                        'Presence sadd failed',
                    );
                }
                client.once('disconnecting', () => {
                    void this.handleDisconnecting(client, userId);
                });
            }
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

    private async handleDisconnecting(client: Socket, userId: number) {
        // Snapshot rooms synchronously before Socket.IO clears client.rooms.
        const rooms = [...client.rooms].filter((room) =>
            room.startsWith('appointment:'),
        );

        try {
            await this.redis.srem(presenceKey(userId), client.id);
        } catch (error) {
            this.logger.warn({ err: error, userId }, 'Presence srem failed');
        }

        if (!(await this.isUserOnline(userId))) {
            for (const room of rooms) {
                this.server
                    .to(room)
                    .emit('presenceUpdate', { userId, online: false });
            }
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
            const appointment = await this.chatService.validateAccess(
                userId,
                Number(payload.appointmentId),
                false,
            );
            const room = `appointment:${payload.appointmentId}`;
            await client.join(room);

            // Ensure presence is recorded even if handleConnection is still awaiting Redis.
            await this.redis.sadd(presenceKey(userId), client.id);

            const peerUserId =
                appointment.patients.user_id === userId
                    ? appointment.counselors.user_id
                    : appointment.patients.user_id;

            client.to(room).emit('presenceUpdate', { userId, online: true });

            return {
                joined: true,
                appointmentId: payload.appointmentId,
                peerOnline: await this.isUserOnline(peerUserId),
            };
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
