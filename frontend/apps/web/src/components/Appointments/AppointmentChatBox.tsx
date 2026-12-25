'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { Loader2, MessageSquare, Send } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@repo/ui/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/components/ui/card';
import { Input } from '@repo/ui/components/ui/input';
import { Skeleton } from '@repo/ui/components/ui/skeleton';
import { toast } from '@repo/ui/components/ui/toast';
import { cn } from '@repo/ui/lib/utils';
import { useAppointmentChatSocket } from '@/hooks/useAppointmentChatSocket';
import type { ChatMessageDto } from '@/lib/api/appointments/types';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';

type AppointmentChatBoxProps = {
    appointmentId: number;
    currentUserId: number | null;
    socketUrl: string;
    socketToken: string | null;
    canSend?: boolean;
};

function mergeMessages(history: ChatMessageDto[], live: ChatMessageDto[]) {
    const seen = new Set(history.map((m) => m.id));
    const uniqueLive = live.filter((m) => !seen.has(m.id));
    return uniqueLive.length === 0 ? history : [...history, ...uniqueLive];
}

function ChatMessagesSkeleton() {
    return (
        <div className="space-y-3">
            <Skeleton className="h-12 w-2/3 rounded-xl" />
            <Skeleton className="ms-auto h-12 w-1/2 rounded-xl" />
            <Skeleton className="h-12 w-3/5 rounded-xl" />
        </div>
    );
}

type ChatMessageBubbleProps = {
    message: ChatMessageDto;
    isMine: boolean;
    timeLabel: string;
};

function ChatMessageBubble({ message, isMine, timeLabel }: ChatMessageBubbleProps) {
    const senderName = `${message.sender.first_name} ${message.sender.last_name}`.trim();

    return (
        <div className={cn('flex flex-col gap-1', isMine ? 'items-end' : 'items-start')}>
            <div
                className={cn(
                    'max-w-[80%] rounded-2xl px-3.5 py-2 text-sm',
                    isMine
                        ? 'bg-primary rounded-ee-sm text-white'
                        : 'bg-muted text-foreground rounded-es-sm',
                )}
            >
                {!isMine && senderName ? (
                    <p className="text-muted-foreground mb-0.5 text-xs font-semibold">
                        {senderName}
                    </p>
                ) : null}
                <p className="wrap-break-word whitespace-pre-wrap">{message.content}</p>
            </div>
            <span className="text-muted-foreground px-1 text-[11px]">{timeLabel}</span>
        </div>
    );
}

type ChatMessageListProps = {
    isPending: boolean;
    isError: boolean;
    messages: ChatMessageDto[];
    currentUserId: number | null;
    loadFailedLabel: string;
    emptyLabel: string;
};

function ChatMessageList({
    isPending,
    isError,
    messages,
    currentUserId,
    loadFailedLabel,
    emptyLabel,
}: ChatMessageListProps) {
    const format = useFormatter();

    if (isPending) {
        return <ChatMessagesSkeleton />;
    }

    if (isError) {
        return <p className="text-destructive my-auto text-center text-sm">{loadFailedLabel}</p>;
    }

    if (messages.length === 0) {
        return <p className="text-muted-foreground my-auto text-center text-sm">{emptyLabel}</p>;
    }

    return (
        <>
            {messages.map((message) => (
                <ChatMessageBubble
                    key={message.id}
                    message={message}
                    isMine={currentUserId != null && message.sender_id === currentUserId}
                    timeLabel={format.dateTime(new Date(message.created_at), {
                        timeStyle: 'short',
                    })}
                />
            ))}
        </>
    );
}

function AppointmentChatBox({
    appointmentId,
    currentUserId,
    socketUrl,
    socketToken,
    canSend = true,
}: AppointmentChatBoxProps) {
    const t = useTranslations('appointmentPage');
    const tChat = useTranslations('appointmentPage.chat');
    const trpc = useTRPC();

    const [liveMessages, setLiveMessages] = useState<ChatMessageDto[]>([]);
    const [draft, setDraft] = useState('');
    const [isSending, setIsSending] = useState(false);
    const bottomRef = useRef<HTMLDivElement | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);

    const appendLiveMessage = useCallback((message: ChatMessageDto) => {
        setLiveMessages((prev) =>
            prev.some((m) => m.id === message.id) ? prev : [...prev, message],
        );
    }, []);

    const { data: me } = useQuery(
        trpc.auth.me.queryOptions(undefined, { enabled: currentUserId == null }),
    );
    const resolvedUserId = currentUserId ?? me?.id ?? null;

    const { isConnected, peerOnline, sendSocketMessage } = useAppointmentChatSocket({
        appointmentId,
        currentUserId: resolvedUserId,
        socketUrl,
        socketToken,
        onNewMessage: appendLiveMessage,
        onError: (msg) => toast.error(msg),
    });

    const { data, isPending, isError, fetchNextPage, hasNextPage, isFetchingNextPage } =
        useInfiniteQuery(
            trpc.appointments.messages.infiniteQueryOptions(
                { appointmentId },
                {
                    getNextPageParam: (lastPage) =>
                        lastPage.hasMore ? (lastPage.nextCursor ?? undefined) : undefined,
                },
            ),
        );

    const sendRestMutation = useMutation(trpc.appointments.sendMessage.mutationOptions());

    const messages = useMemo(() => {
        if (!data) return liveMessages;
        const history = [...data.pages].reverse().flatMap((page) => page.messages);
        return mergeMessages(history, liveMessages);
    }, [data, liveMessages]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages.length]);

    async function handleSend(e: React.FormEvent) {
        e.preventDefault();
        const content = draft.trim();
        if (!canSend || !content || isSending) return;

        setIsSending(true);
        try {
            const socketResult = await sendSocketMessage(content);
            const created =
                socketResult ?? (await sendRestMutation.mutateAsync({ appointmentId, content }));
            appendLiveMessage(created);
            setDraft('');
        } catch (error) {
            toast.error(getClientErrorMessage(error, tChat('sendFailed')));
        } finally {
            setIsSending(false);
            requestAnimationFrame(() => inputRef.current?.focus());
        }
    }

    return (
        <Card className="flex flex-col lg:col-span-2">
            <CardHeader className="border-sidebar-border flex flex-row items-center justify-between gap-2 border-b pb-4">
                <CardTitle className="flex items-center gap-2">
                    <MessageSquare className="size-4" />
                    {t('chatTitle')}
                </CardTitle>
                <div className="flex items-center gap-2">
                    <span
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
                            peerOnline
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-muted text-muted-foreground',
                        )}
                    >
                        <span
                            className={cn(
                                'size-1.5 rounded-full',
                                peerOnline ? 'bg-emerald-500' : 'bg-muted-foreground',
                            )}
                        />
                        {peerOnline ? tChat('peerOnline') : tChat('peerOffline')}
                    </span>
                    <span
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
                            isConnected
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-muted text-muted-foreground',
                        )}
                    >
                        <span
                            className={cn(
                                'size-1.5 rounded-full',
                                isConnected ? 'bg-emerald-500' : 'bg-muted-foreground',
                            )}
                        />
                        {isConnected ? tChat('live') : tChat('connecting')}
                    </span>
                </div>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col gap-4 pt-4">
                <div className="flex max-h-112 min-h-80 flex-1 flex-col gap-3 overflow-y-auto pr-1">
                    {hasNextPage ? (
                        <div className="flex justify-center">
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isFetchingNextPage}
                                onClick={() => fetchNextPage()}
                            >
                                {isFetchingNextPage ? tChat('loadingOlder') : tChat('loadOlder')}
                            </Button>
                        </div>
                    ) : null}

                    <ChatMessageList
                        isPending={isPending}
                        isError={isError}
                        messages={messages}
                        currentUserId={resolvedUserId}
                        loadFailedLabel={tChat('loadFailed')}
                        emptyLabel={tChat('empty')}
                    />
                    <div ref={bottomRef} />
                </div>

                {canSend ? (
                    <form
                        onSubmit={handleSend}
                        className="border-sidebar-border flex items-center gap-2 border-t pt-3"
                    >
                        <Input
                            ref={inputRef}
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            placeholder={tChat('inputPlaceholder')}
                            maxLength={2000}
                            readOnly={isSending}
                            className="py-2.5"
                        />
                        <Button
                            type="submit"
                            size="lg"
                            disabled={!draft.trim() || isSending}
                            className="h-11 shrink-0 gap-1.5 px-5"
                        >
                            {isSending ? (
                                <Loader2 className="size-4 animate-spin" />
                            ) : (
                                <Send className="size-4" />
                            )}
                            {isSending ? tChat('sending') : tChat('send')}
                        </Button>
                    </form>
                ) : (
                    <p className="border-sidebar-border text-muted-foreground border-t pt-3 text-center text-sm">
                        {t('sessionEnded')}
                    </p>
                )}
            </CardContent>
        </Card>
    );
}

export { AppointmentChatBox };
