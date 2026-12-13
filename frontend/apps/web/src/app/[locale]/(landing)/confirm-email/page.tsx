import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { AuthPageShell } from '@/components/Auth/AuthPageShell';
import ConfirmEmailForm from '@/components/Auth/ConfirmEmailForm';

export default async function ConfirmEmailPage(
    props: PageProps<'/[locale]/confirm-email'>,
) {
    const t = await getTranslations('confirmEmailPage');
    const searchParams = await props.searchParams;
    const token =
        typeof searchParams.token === 'string' ? searchParams.token : undefined;

    if (!token) {
        return (
            <AuthPageShell title={t('title')}>
                <div className="space-y-6">
                    <p className="text-foreground text-sm leading-6">{t('missingToken')}</p>
                    <Link
                        href="/signin"
                        className="text-primary-light text-sm font-medium hover:underline"
                    >
                        {t('signIn')}
                    </Link>
                </div>
            </AuthPageShell>
        );
    }

    return (
        <AuthPageShell title={t('title')}>
            <ConfirmEmailForm token={token} />
        </AuthPageShell>
    );
}
