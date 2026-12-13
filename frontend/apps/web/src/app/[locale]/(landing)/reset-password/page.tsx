import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { AuthPageShell } from '@/components/Auth/AuthPageShell';
import ResetPasswordForm from '@/components/Auth/ResetPasswordForm';

export default async function ResetPasswordPage({
    searchParams,
}: {
    searchParams: Promise<{ token?: string }>;
}) {
    const t = await getTranslations('resetPasswordPage');
    const { token } = await searchParams;

    if (!token) {
        return (
            <AuthPageShell title={t('title')}>
                <div className="space-y-4">
                    <p className="text-foreground text-sm leading-6">{t('missingToken')}</p>
                    <Link
                        href="/forgot-password"
                        className="text-primary-light text-sm font-medium hover:underline"
                    >
                        {t('requestNewLink')}
                    </Link>
                </div>
            </AuthPageShell>
        );
    }

    return (
        <AuthPageShell title={t('title')} description={t('description')}>
            <ResetPasswordForm token={token} />
        </AuthPageShell>
    );
}
