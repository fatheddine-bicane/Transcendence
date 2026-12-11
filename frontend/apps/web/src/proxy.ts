import { NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { REQUEST_ID_HEADER, resolveRequestId } from '@repo/logger/schema';
import { routing } from './i18n/routing';

const nextIntlMiddleware = createMiddleware(routing);

export default function proxy(request: NextRequest) {
    // Correlation id shared by the proxy, server logs, client logs
    // (via the layout provider) and — once it exists — the API gateway.
    const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER) ?? undefined);

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set(REQUEST_ID_HEADER, requestId);

    const response = nextIntlMiddleware(new NextRequest(request, { headers: requestHeaders }));
    response.headers.set(REQUEST_ID_HEADER, requestId);

    return response;
}

export const config = {
    // Match all pathnames except for
    // - … if they start with `/api`, `/trpc`, `/_next` or `/_vercel`
    // - … the ones containing a dot (e.g. `favicon.ico`)
    matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)',
};
