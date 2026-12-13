import { getTranslations } from 'next-intl/server';
import { AuthPageShell } from '@/components/Auth/AuthPageShell';
import ConfirmEmailForm from '@/components/Auth/ConfirmEmailForm';

export default async function ConfirmEmailPage({
    searchParams,
}: {
    searchParams: Promise<{ token?: string }>;
}) {
    const t = await getTranslations('confirmEmailPage');
    const { token } = await searchParams;

    return (
        <AuthPageShell title={t('title')}>
            <ConfirmEmailForm token={token} />
        </AuthPageShell>
    );
}
