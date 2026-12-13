'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { buttonVariants } from '@repo/ui/components/ui/button';
import { useTRPC } from '@/trpc/client';

type ConfirmEmailFormProps = {
    token: string | undefined;
};

function ConfirmEmailForm({ token }: ConfirmEmailFormProps) {
    const t = useTranslations('confirmEmailPage');
    const trpc = useTRPC();
    const started = useRef(false);
    const [status, setStatus] = useState<'idle' | 'ok' | 'error'>(token ? 'idle' : 'error');
    const [message, setMessage] = useState(token ? t('confirming') : t('missingToken'));

    const confirmEmailMutation = useMutation(trpc.auth.confirmEmail.mutationOptions());

    useEffect(() => {
        if (!token || started.current) {
            return;
        }
        started.current = true;

        confirmEmailMutation
            .mutateAsync({ token })
            .then(() => {
                setStatus('ok');
                setMessage(t('success'));
            })
            .catch((error: unknown) => {
                setStatus('error');
                setMessage(error instanceof TRPCClientError ? error.message : t('genericError'));
            });
    }, [confirmEmailMutation, t, token]);

    return (
        <div className="space-y-6">
            <p className="text-foreground text-sm leading-6">{message}</p>
            {status === 'ok' ? (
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
            ) : null}
            {status === 'error' ? (
                <Link
                    href="/signin"
                    className="text-primary-light text-sm font-medium hover:underline"
                >
                    {t('signIn')}
                </Link>
            ) : null}
        </div>
    );
}

export default ConfirmEmailForm;
