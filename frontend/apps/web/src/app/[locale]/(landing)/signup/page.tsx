import { getTranslations } from 'next-intl/server';
import { AuthPageShell } from '@/components/Auth/AuthPageShell';
import SignUpForm from '@/components/Auth/SignUpForm';

export default async function SignUpPage() {
    const t = await getTranslations('signUpPage');

    return (
        <AuthPageShell title={t('title')} description={t('description')}>
            <SignUpForm />
        </AuthPageShell>
    );
}
