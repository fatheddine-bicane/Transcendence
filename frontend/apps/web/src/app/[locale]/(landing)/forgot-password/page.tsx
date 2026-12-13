import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { AuthPageShell } from '@/components/Auth/AuthPageShell';
import ForgotPasswordForm from '@/components/Auth/ForgotPasswordForm';

export default async function ForgotPasswordPage() {
    const t = await getTranslations('forgotPasswordPage');

    return (
        <AuthPageShell
            title={t('title')}
            description={t('description')}
            footer={
                <Link
                    href="/signin"
                    className="text-primary-light text-center text-sm font-medium hover:underline"
                >
                    {t('backToSignIn')}
                </Link>
            }
        >
            <ForgotPasswordForm />
        </AuthPageShell>
    );
}
