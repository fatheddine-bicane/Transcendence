'use client';

import { useTranslations } from 'next-intl';
import { RouteError } from '@/components/RouteError';

type Props = {
    error: Error;
    reset(): void;
};

export default function CounselorsError({ error, reset }: Props) {
    const t = useTranslations('counselorsPage.error');

    return (
        <RouteError
            error={error}
            reset={reset}
            centered={false}
            logMessage="Counselors list route error"
            title={t('title')}
            description={t('description')}
            resetLabel={t('retry')}
        />
    );
}
