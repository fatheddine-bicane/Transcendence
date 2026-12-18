import { getTranslations } from 'next-intl/server';
import { Lock, Shield } from 'lucide-react';
import SignUpForm from '@/components/Auth/SignUpForm';

export default async function SignUp() {
    const t = await getTranslations('signUpPage');

    return (
        <section className="bg-accent relative w-full overflow-hidden py-5 lg:py-10">
            <div
                className="bg-primary-lighter/60 pointer-events-none absolute -top-16 right-8 size-72 rounded-full blur-3xl"
                aria-hidden
            />
            <div
                className="pointer-events-none absolute top-1/2 -left-12 size-80 -translate-y-1/2 rounded-full bg-[#e6eeff]/40 blur-3xl"
                aria-hidden
            />

            <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 md:gap-8 md:px-6 lg:px-8">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div className="flex max-w-xl flex-col gap-1">
                        <p className="bg-primary-lighter text-primary-light inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-xs font-medium tracking-wide">
                            <Lock className="size-3.5 shrink-0" aria-hidden />
                            {t('stepBadge')}
                        </p>
                        <h1 className="font-jakarta text-input pt-1 text-[1.875rem] leading-9.5 font-semibold tracking-tight">
                            {t('title')}
                        </h1>
                        <p className="text-foreground text-base leading-6">{t('description')}</p>
                    </div>

                    <div className="bg-sidebar flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 shadow-sm">
                        <Shield className="text-primary-light size-4 shrink-0" aria-hidden />
                        <div>
                            <p className="text-foreground text-[0.6875rem] font-semibold tracking-[0.06em] uppercase">
                                {t('cndpEyebrow')}
                            </p>
                            <p className="text-input text-xs font-semibold tracking-wide">
                                {t('cndpTitle')}
                            </p>
                        </div>
                    </div>
                </div>

                <SignUpForm />
            </div>
        </section>
    );
}
