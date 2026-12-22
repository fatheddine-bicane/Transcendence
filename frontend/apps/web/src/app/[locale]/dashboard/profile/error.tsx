'use client';

import { useTranslations } from 'next-intl';
import { RouteError } from '@/components/RouteError';

type Props = {
    error: Error;
    reset(): void;
};

export default function ProfileError({ error, reset }: Props) {
    const t = useTranslations('profilePage');

    return (
        <RouteError
            error={error}
            reset={reset}
            centered={false}
            logMessage="Profile route error"
            title={t('errorTitle')}
            description={t('errorDescription')}
            resetLabel={t('retry')}
        />
    );
}
