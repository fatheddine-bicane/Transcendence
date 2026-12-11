import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { cn } from '@repo/ui/lib/utils';
import '@repo/ui/styles.css';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { Suspense, type ReactNode } from 'react';
import { REQUEST_ID_HEADER } from '@repo/logger/schema';
import { getLocaleTxtDir, routing } from '@/i18n/routing';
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

export function generateStaticParams() {
    return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('manifest');

    return {
        title: t('name'),
        description: t('description'),
    };
}

// `headers()` blocks prerendering under Cache Components, so it lives
// in this async component inside a Suspense boundary in the layout.
async function RequestIdProviderWithHeaders({ children }: { children: ReactNode }) {
    const requestId = (await headers()).get(REQUEST_ID_HEADER) ?? '';

    return <RequestIdProvider requestId={requestId}>{children}</RequestIdProvider>;
}

async function RootLayout({ children }: LayoutProps<'/[locale]'>) {
    const locale = await getLocale();

    return (
        <html
            lang={locale}
            dir={getLocaleTxtDir(locale)}
            className={cn(
                inter.variable,
                plusJakartaSans.variable,
                'h-full scroll-smooth antialiased',
            )}
        >
            <body className="size-full">
                <Suspense fallback={null}>
                    <RequestIdProviderWithHeaders>
                        <TRPCReactProvider locale={locale}>
                            <NextIntlClientProvider>{children}</NextIntlClientProvider>
                        </TRPCReactProvider>
                    </RequestIdProviderWithHeaders>
                </Suspense>
            </body>
        </html>
    );
}

export default RootLayout;
