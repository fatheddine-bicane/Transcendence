import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { headers } from 'next/headers';
import { Suspense, type ReactNode } from 'react';
import { cn } from '@repo/ui/lib/utils';
import '@repo/ui/styles.css';
import { REQUEST_ID_HEADER, resolveRequestId } from '@repo/logger/schema';
import { RequestIdProvider } from '@/lib/client-logger';
import { TRPCReactProvider } from '@/trpc/client';

const inter = Inter({
    variable: '--font-inter-family',
    subsets: ['latin'],
});

const plusJakartaSans = Plus_Jakarta_Sans({
    variable: '--font-jakarta-family',
    subsets: ['latin'],
});

export const metadata: Metadata = {
    title: 'Nafs Internal',
    description: 'Internal staff portal',
};

// `headers()` blocks prerendering under Cache Components, so it lives
// in this async component inside a Suspense boundary in the layout.
async function RequestIdProviderWithHeaders({ children }: { children: ReactNode }) {
    const requestId = resolveRequestId((await headers()).get(REQUEST_ID_HEADER) ?? undefined);

    return <RequestIdProvider requestId={requestId}>{children}</RequestIdProvider>;
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
    return (
        <html
            lang="en"
            className={cn(
                inter.variable,
                plusJakartaSans.variable,
                'h-full scroll-smooth antialiased',
            )}
        >
            <body className="size-full">
                <Suspense fallback={null}>
                    <RequestIdProviderWithHeaders>
                        <TRPCReactProvider>{children}</TRPCReactProvider>
                    </RequestIdProviderWithHeaders>
                </Suspense>
            </body>
        </html>
    );
}
