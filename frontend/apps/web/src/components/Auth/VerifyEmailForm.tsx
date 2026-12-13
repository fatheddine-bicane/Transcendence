'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@repo/ui/components/ui/button';
import { useTRPC } from '@/trpc/client';

function VerifyEmailForm() {
    const t = useTranslations('verifyEmailPage');
    const trpc = useTRPC();
    const router = useRouter();
    const [resent, setResent] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const resendMutation = useMutation(trpc.auth.resendConfirmation.mutationOptions());
    const signOutMutation = useMutation(trpc.auth.signOut.mutationOptions());

    async function handleResend() {
        setError(null);
        try {
            await resendMutation.mutateAsync();
            setResent(true);
        } catch (caught) {
            setError(caught instanceof TRPCClientError ? caught.message : t('genericError'));
        }
    }

    async function handleSignOut() {
        await signOutMutation.mutateAsync();
        router.push('/signin');
    }

    return (
        <div className="space-y-4">
            {error ? (
                <p
                    role="alert"
                    className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-3 py-3 text-center text-sm"
                >
                    {error}
                </p>
            ) : null}
            {resent ? <p className="text-foreground text-sm leading-6">{t('resent')}</p> : null}
            <Button
                type="button"
                size="lg"
                className="bg-primary-light hover:bg-primary-light/90 h-auto w-full rounded-xl px-6 py-4 text-sm font-medium text-white shadow-md"
                disabled={resendMutation.isPending}
                onClick={() => void handleResend()}
            >
                {resendMutation.isPending ? t('resending') : t('resend')}
            </Button>
            <Button
                type="button"
                variant="ghost"
                className="w-full"
                disabled={signOutMutation.isPending}
                onClick={() => void handleSignOut()}
            >
                {t('signOut')}
            </Button>
        </div>
    );
}

export default VerifyEmailForm;
