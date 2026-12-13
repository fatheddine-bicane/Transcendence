'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button, buttonVariants } from '@repo/ui/components/ui/button';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';

type ConfirmEmailFormProps = {
    token: string;
};

function ConfirmEmailForm({ token }: ConfirmEmailFormProps) {
    const t = useTranslations('confirmEmailPage');
    const trpc = useTRPC();
    const [status, setStatus] = useState<'idle' | 'ok' | 'error'>('idle');
    const [message, setMessage] = useState(t('description'));

    const confirmEmailMutation = useMutation(trpc.auth.confirmEmail.mutationOptions());

    async function handleConfirm() {
        setMessage(t('confirming'));
        try {
            await confirmEmailMutation.mutateAsync({ token });
            setStatus('ok');
            setMessage(t('success'));
        } catch (error) {
            setStatus('error');
            setMessage(getClientErrorMessage(error, t('genericError')));
        }
    }

    if (status === 'ok') {
        return (
            <div className="space-y-6">
                <p className="text-foreground text-sm leading-6">{message}</p>
                <Link
                    href="/dashboard"
                    className={buttonVariants({
                        size: 'lg',
                        className:
                            'bg-primary-light hover:bg-primary-light/90 h-auto w-full rounded-xl px-6 py-4 text-sm font-medium text-white shadow-md',
                    })}
                >
                    {t('continue')}
                </Link>
            </div>
        );
    }

    if (status === 'error') {
        return (
            <div className="space-y-6">
                <p className="text-foreground text-sm leading-6">{message}</p>
                <Link
                    href="/signin"
                    className="text-primary-light text-sm font-medium hover:underline"
                >
                    {t('signIn')}
                </Link>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <p className="text-foreground text-sm leading-6">{message}</p>
            <Button
                type="button"
                size="lg"
                className="bg-primary-light hover:bg-primary-light/90 h-auto w-full rounded-xl px-6 py-4 text-sm font-medium text-white shadow-md"
                disabled={confirmEmailMutation.isPending}
                onClick={() => void handleConfirm()}
            >
                {confirmEmailMutation.isPending ? t('confirming') : t('submit')}
            </Button>
        </div>
    );
}

export default ConfirmEmailForm;
