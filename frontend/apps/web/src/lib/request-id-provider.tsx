import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { REQUEST_ID_HEADER } from '@repo/logger/schema';
import { RequestIdClientProvider } from '@/lib/client-logger';

/**
 * Reads the correlation id from request headers (set by proxy.ts) and
 * provides it to client code. Must be rendered inside a Suspense boundary
 * because `headers()` blocks prerendering under Cache Components.
 */
async function RequestIdProvider({ children }: { children: ReactNode }) {
    const requestId = (await headers()).get(REQUEST_ID_HEADER) ?? '';

    return <RequestIdClientProvider requestId={requestId}>{children}</RequestIdClientProvider>;
}

export { RequestIdProvider };
