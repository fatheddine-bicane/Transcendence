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
import { HttpException } from '@nestjs/common';
import { Public } from '../auth/decorators/auth.decorator.js';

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
@Public()
export class ChatGateway implements OnGatewayConnection {
    @WebSocketServer()
    server: Server;

    constructor(
        private readonly jwtService: JwtService,
        private readonly chatService: ChatService,
    ) {}

    handleConnection(client: Socket) {
        try {
            const accessToken = this.extractToken(client);
            if (!accessToken) {
                client.disconnect();
                return;
            }
            const token = this.jwtService.verify(accessToken);
            const userId = Number(token.sub);
            if (!Number.isInteger(userId) || token.jti) {
                client.disconnect();
                return;
            }
            client.data.userId = userId;
        } catch {
            client.disconnect();
        }
    }

    @SubscribeMessage('joinSession')
    async handleJoinSession(
        @ConnectedSocket() client: Socket,
        @MessageBody() payload: { appointmentId: number },
    ) {
        const userId: number | undefined = client.data.userId;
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
        const userId: number | undefined = client.data.userId;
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

    private extractToken(client: Socket): string | undefined {
        const authToken = client.handshake.auth?.token;
        if (typeof authToken === 'string' && authToken.trim()) {
            return authToken.trim();
        }

        const authHeader = client.handshake.headers?.authorization;
        if (!authHeader) return undefined;

        const [type, accessToken] = authHeader.split(' ');
        if (type !== 'Bearer' || !accessToken) return undefined;

        return accessToken;
    }
}
