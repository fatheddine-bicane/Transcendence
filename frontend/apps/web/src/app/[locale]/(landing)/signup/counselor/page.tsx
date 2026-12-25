import { getTranslations } from 'next-intl/server';
import SignUpForm from '@/components/Auth/SignUpForm';
import { requireGuestAccess } from '@/lib/api/auth';

export default async function CounselorSignUp() {
    await requireGuestAccess();
    const t = await getTranslations('counselorSignUpPage');

    return (
        <section className="bg-accent w-full py-5 lg:py-10">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 md:px-6 lg:px-8">
                <div className="flex flex-col gap-2">
                    <h1 className="font-jakarta text-input text-[1.875rem] leading-9.5 font-semibold tracking-tight">
                        {t('title')}
                    </h1>
                    <p className="text-foreground text-base leading-6">{t('description')}</p>
                </div>

                <SignUpForm userType="counselor" />
            </div>
        </section>
    );
}
