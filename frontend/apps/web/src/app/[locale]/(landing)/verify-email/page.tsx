import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { AuthPageShell } from '@/components/Auth/AuthPageShell';
import { RequireAccess } from '@/components/Auth/RequireAccess';
import VerifyEmailForm from '@/components/Auth/VerifyEmailForm';
import { caller } from '@/trpc/server';

async function VerifyEmailGate() {
    const me = await caller.auth.me();
    if (me.emailVerified) {
        redirect({ href: '/dashboard', locale: await getLocale() });
    }

    const t = await getTranslations('verifyEmailPage');

    return (
        <AuthPageShell title={t('title')} description={t('description')}>
            <VerifyEmailForm />
        </AuthPageShell>
    );
}

export default function VerifyEmailPage() {
    return (
        <RequireAccess>
            <VerifyEmailGate />
        </RequireAccess>
    );
}
