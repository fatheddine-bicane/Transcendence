import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { buttonVariants } from '@repo/ui/components/ui/button';

type ConfirmEmailResultProps = {
    status: 'ok' | 'error';
    message: string;
};

async function ConfirmEmailResult({ status, message }: ConfirmEmailResultProps) {
    const t = await getTranslations('confirmEmailPage');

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
            ) : (
                <Link
                    href="/signin"
                    className="text-primary-light text-sm font-medium hover:underline"
                >
                    {t('signIn')}
                </Link>
            )}
        </div>
    );
}

export { ConfirmEmailResult };
export type { ConfirmEmailResultProps };
