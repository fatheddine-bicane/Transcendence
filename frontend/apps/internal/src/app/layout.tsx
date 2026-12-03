import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { headers } from 'next/headers';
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

export default async function RootLayout({ children }: LayoutProps<'/'>) {
    const requestId = resolveRequestId((await headers()).get(REQUEST_ID_HEADER) ?? undefined);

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
                <TRPCReactProvider>
                    <RequestIdProvider requestId={requestId}>{children}</RequestIdProvider>
                </TRPCReactProvider>
            </body>
        </html>
    );
}
