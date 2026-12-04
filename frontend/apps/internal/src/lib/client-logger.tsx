'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { createClientLogger, type ClientLogger } from '@repo/logger/client';

const RequestIdContext = createContext<string | undefined>(undefined);

/**
 * Provides the page's correlation id (resolved in the root layout) to
 * client code so client log events carry the same `request_id` as the
 * server logs for the page view.
 */
export function RequestIdProvider({
    requestId,
    children,
}: {
    requestId: string;
    children: ReactNode;
}) {
    return <RequestIdContext.Provider value={requestId}>{children}</RequestIdContext.Provider>;
}

export function useRequestId(): string {
    const requestId = useContext(RequestIdContext);

    if (requestId === undefined) {
        throw new Error('useRequestId must be used within a RequestIdProvider');
    }

    return requestId;
}

export function useClientLogger(): ClientLogger {
    const requestId = useRequestId();

    return useMemo(() => createClientLogger({ requestId: () => requestId }), [requestId]);
}
