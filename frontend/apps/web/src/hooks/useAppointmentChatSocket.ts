'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { ChatMessageDto } from '@/lib/api/appointments/types';

type Opts = {
    appointmentId: number;
    socketUrl: string;
    socketToken: string | null;
    onNewMessage: (message: ChatMessageDto) => void;
    onError?: (message: string) => void;
};

type SocketAckError = {
    status?: string;
    message?: string;
};

function useAppointmentChatSocket({
    appointmentId,
    socketUrl,
    socketToken,
    onNewMessage,
    onError,
}: Opts) {
    const [isConnected, setIsConnected] = useState(false);
    const socketRef = useRef<Socket | null>(null);
    const onNewMessageRef = useRef(onNewMessage);
    const onErrorRef = useRef(onError);

    useEffect(() => {
        onNewMessageRef.current = onNewMessage;
    }, [onNewMessage]);

    useEffect(() => {
        onErrorRef.current = onError;
    }, [onError]);

    useEffect(() => {
        if (!socketToken) return;

        const socket = io(`${socketUrl}/chat`, {
            auth: { token: socketToken },
            transports: ['websocket', 'polling'],
        });
        socketRef.current = socket;

        socket.on('connect', () => {
            socket.emit('joinSession', { appointmentId }, (ack?: { joined?: boolean }) => {
                setIsConnected(Boolean(ack?.joined));
            });
        });

        socket.on('disconnect', () => {
            setIsConnected(false);
        });

        socket.on('newMessage', (message: ChatMessageDto) => {
            if (message.appointment_id === appointmentId) {
                onNewMessageRef.current(message);
            }
        });

        socket.on('exception', (payload: SocketAckError | string) => {
            const msg = typeof payload === 'string' ? payload : payload?.message;
            if (msg) {
                onErrorRef.current?.(msg);
            }
        });

        return () => {
            socket.disconnect();
            socketRef.current = null;
            setIsConnected(false);
        };
    }, [appointmentId, socketToken, socketUrl]);

    const sendSocketMessage = useCallback(
        (content: string) => {
            const socket = socketRef.current;
            if (!socket || !socket.connected) {
                return Promise.resolve(null);
            }

            return new Promise<ChatMessageDto>((resolve, reject) => {
                socket.emit(
                    'sendMessage',
                    { appointmentId, content },
                    (response: ChatMessageDto | SocketAckError) => {
                        if (
                            response &&
                            typeof response === 'object' &&
                            'id' in response &&
                            typeof response.id === 'number'
                        ) {
                            resolve(response);
                            return;
                        }

                        const errMsg =
                            response &&
                            typeof response === 'object' &&
                            'message' in response &&
                            typeof response.message === 'string'
                                ? response.message
                                : undefined;
                        reject(new Error(errMsg ?? 'SOCKET_SEND_FAILED'));
                    },
                );
            });
        },
        [appointmentId],
    );

    return { isConnected, sendSocketMessage };
}

export { useAppointmentChatSocket };
