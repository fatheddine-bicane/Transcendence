'use client';

import { useTranslations } from 'next-intl';
import { Check, Mail, Shield, Timer } from 'lucide-react';

type EmailVerificationPanelProps = {
    email: string;
};

function EmailVerificationPanel({ email }: EmailVerificationPanelProps) {
    const t = useTranslations('signUpPage');
    const displayEmail = email.trim() || t('emailPreviewPlaceholder');

    return (
        <>
            <div className="bg-sidebar relative flex flex-col gap-4 overflow-hidden rounded-2xl px-6 pt-8 shadow-[0px_20px_25px_-5px_#0000001a,0px_8px_10px_-6px_#0000001a]">
                <div className="bg-primary absolute inset-x-0 top-0 h-1.5" aria-hidden />

                <div className="flex items-start justify-between gap-3">
                    <div className="bg-primary-lighter flex size-12 shrink-0 items-center justify-center rounded-2xl">
                        <Mail className="text-primary-light size-5" aria-hidden />
                    </div>
                    <p className="bg-primary-lighter text-primary-deep flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold tracking-[0.06em] uppercase">
                        <span className="bg-primary-light size-1.5 rounded-full" aria-hidden />
                        {t('verifyStatus')}
                    </p>
                </div>

                <div className="flex flex-col gap-1">
                    <h2 className="font-jakarta text-input text-2xl font-semibold">
                        {t('verifyTitle')}
                    </h2>
                    <p className="text-foreground text-base leading-6">{t('verifyDescription')}</p>
                    <div className="bg-muted mt-2 flex items-center gap-2 rounded-lg px-3 py-1.5">
                        <Mail className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                        <p className="text-input truncate text-lg font-medium">{displayEmail}</p>
                    </div>
                </div>

                <div className="flex flex-col gap-4 py-2">
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-3">
                            <p className="text-input text-sm font-medium">{t('otpLabel')}</p>
                            <p className="text-foreground text-xs font-medium tracking-wide">
                                {t('otpHint')}
                            </p>
                        </div>
                        <div className="flex items-center justify-between gap-2" aria-hidden>
                            {Array.from({ length: 6 }, (_, index) => (
                                <div
                                    key={index}
                                    className="bg-accent text-muted-foreground font-jakarta flex h-14 w-12 items-center justify-center rounded-xl text-2xl font-semibold"
                                >
                                    •
                                </div>
                            ))}
                        </div>
                        <p className="text-foreground sr-only">{t('otpUnavailable')}</p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <p className="text-foreground flex items-center gap-1.5 text-sm">
                            <Timer className="size-3.5 shrink-0" aria-hidden />
                            {t('resendPending')}
                        </p>
                        <p className="text-primary-light text-sm font-medium opacity-60">
                            {t('changeEmail')}
                        </p>
                    </div>

                    <button
                        type="button"
                        disabled
                        className="bg-primary font-jakarta flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl px-6 py-4 text-xl font-semibold text-white opacity-70 shadow-md"
                    >
                        <Shield className="size-4 shrink-0" aria-hidden />
                        {t('verifySubmit')}
                    </button>
                </div>

                <div className="bg-accent -mx-6 flex items-center gap-3 px-6 py-4">
                    <Shield className="text-primary-light size-4 shrink-0" aria-hidden />
                    <div className="min-w-0">
                        <p className="text-input text-sm font-semibold">{t('queueTitle')}</p>
                        <p className="text-foreground text-sm">{t('queueBody')}</p>
                    </div>
                </div>
            </div>

            <div className="bg-background flex flex-col gap-3 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center gap-2">
                    <Shield className="text-primary-light size-4 shrink-0" aria-hidden />
                    <h3 className="font-jakarta text-input text-xl font-semibold">
                        {t('discretionTitle')}
                    </h3>
                </div>
                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                    <div className="flex items-start gap-2.5">
                        <div className="bg-primary-lighter flex size-6 shrink-0 items-center justify-center rounded-full">
                            <Check className="text-primary-light size-3" aria-hidden />
                        </div>
                        <div className="min-w-0">
                            <p className="text-input text-xs font-semibold tracking-wide">
                                {t('discretion1Title')}
                            </p>
                            <p className="text-foreground text-sm leading-5">
                                {t('discretion1Body')}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                        <div className="bg-primary-lighter flex size-6 shrink-0 items-center justify-center rounded-full">
                            <Check className="text-primary-light size-3" aria-hidden />
                        </div>
                        <div className="min-w-0">
                            <p className="text-input text-xs font-semibold tracking-wide">
                                {t('discretion2Title')}
                            </p>
                            <p className="text-foreground text-sm leading-5">
                                {t('discretion2Body')}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

export { EmailVerificationPanel };
