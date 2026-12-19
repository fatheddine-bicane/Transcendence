'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { RouteError } from '@/components/RouteError';
import { routes } from '@/lib/routes';

type Props = {
    error: Error;
    reset(): void;
};

export default function CounselorDetailsError({ error, reset }: Props) {
    const t = useTranslations('counselorsPage.details.error');

    return (
        <RouteError
            error={error}
            reset={reset}
            centered={false}
            logMessage="Counselor details route error"
            title={t('title')}
            description={t('description')}
            resetLabel={t('retry')}
            secondaryAction={
                <Link
                    href={routes.counselors}
                    className="text-primary underline underline-offset-2"
                >
                    {t('back')}
                </Link>
            }
        />
    );
}
