import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { cn } from '@repo/ui/lib/utils';
import { Toaster } from '@repo/ui/components/ui/toast';
import '@repo/ui/styles.css';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { getLocaleTxtDir, routing } from '@/i18n/routing';
import { RequestIdProvider } from '@/lib/request-id-provider';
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
                <Toaster>
                    <Suspense fallback={null}>
                        <RequestIdProvider>
                            <TRPCReactProvider locale={locale}>
                                <NextIntlClientProvider>{children}</NextIntlClientProvider>
                            </TRPCReactProvider>
                        </RequestIdProvider>
                    </Suspense>
                </Toaster>
            </body>
        </html>
    );
}

export default RootLayout;
