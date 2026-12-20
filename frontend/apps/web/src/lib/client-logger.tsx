'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { createClientLogger, type ClientLogger } from '@repo/logger/client';

const RequestIdContext = createContext<string | undefined>(undefined);

/**
 * Client context for the page correlation id. Prefer the server
 * `RequestIdProvider` from `@/lib/request-id-provider` in layouts.
 */
function RequestIdClientProvider({
    requestId,
    children,
}: {
    requestId: string;
    children: ReactNode;
}) {
    return <RequestIdContext.Provider value={requestId}>{children}</RequestIdContext.Provider>;
}

function useRequestId(): string {
    const requestId = useContext(RequestIdContext);

    if (requestId === undefined) {
        throw new Error('useRequestId must be used within a RequestIdProvider');
    }

    return requestId;
}

function useClientLogger(): ClientLogger {
    const requestId = useRequestId();

    return useMemo(() => createClientLogger({ requestId: () => requestId }), [requestId]);
}

export { RequestIdClientProvider, useClientLogger, useRequestId };
