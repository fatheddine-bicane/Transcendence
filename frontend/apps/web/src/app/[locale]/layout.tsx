import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { cn } from '@repo/ui/lib/utils';
import '@repo/ui/styles.css';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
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

async function RootLayout({ children }: LayoutProps<'/[locale]'>) {
    const locale = await getLocale();
    const requestId = (await headers()).get(REQUEST_ID_HEADER) ?? '';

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
                <TRPCReactProvider locale={locale}>
                    <NextIntlClientProvider>
                        <RequestIdProvider requestId={requestId}>{children}</RequestIdProvider>
                    </NextIntlClientProvider>
                </TRPCReactProvider>
            </body>
        </html>
    );
}

export default RootLayout;
