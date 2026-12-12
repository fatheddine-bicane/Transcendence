import { NextRequest, NextResponse } from 'next/server';
import { REQUEST_ID_HEADER, resolveRequestId } from '@repo/logger/schema';

export default function proxy(request: NextRequest) {
    // Correlation id shared by the proxy, server logs, client logs
    // (via the layout provider) and the API gateway / tRPC BFF.
    const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER) ?? undefined);

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set(REQUEST_ID_HEADER, requestId);

    const response = NextResponse.next({
        request: { headers: requestHeaders },
    });
    response.headers.set(REQUEST_ID_HEADER, requestId);

    return response;
}

export const config = {
    matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)',
};
