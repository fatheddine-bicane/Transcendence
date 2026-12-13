import { cache } from 'react';
import { TRPCError } from '@trpc/server';
import { getTranslations } from 'next-intl/server';
import { AuthPageShell } from '@/components/Auth/AuthPageShell';
import { ConfirmEmailResult } from '@/components/Auth/ConfirmEmailResult';
import { caller } from '@/trpc/server';

/** One confirm attempt per request (dedupes Strict Mode / RSC double render). */
const confirmEmailOnce = cache(async (token: string) => {
    try {
        await caller.auth.confirmEmail({ token });
        return { ok: true as const, message: null };
    } catch (error) {
        const message = error instanceof TRPCError && error.message ? error.message : null;
        return { ok: false as const, message };
    }
});

export default async function ConfirmEmailPage({
    searchParams,
}: {
    searchParams: Promise<{ token?: string }>;
}) {
    const t = await getTranslations('confirmEmailPage');
    const { token } = await searchParams;

    if (!token) {
        return (
            <AuthPageShell title={t('title')}>
                <ConfirmEmailResult status="error" message={t('missingToken')} />
            </AuthPageShell>
        );
    }

    const result = await confirmEmailOnce(token);

    return (
        <AuthPageShell title={t('title')}>
            <ConfirmEmailResult
                status={result.ok ? 'ok' : 'error'}
                message={result.ok ? t('success') : (result.message ?? t('genericError'))}
            />
        </AuthPageShell>
    );
}
