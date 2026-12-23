'use client';

import { useTranslations } from 'next-intl';
import { RouteError } from '@/components/RouteError';

type Props = {
    error: Error;
    reset(): void;
};

export default function AppointmentError({ error, reset }: Props) {
    const t = useTranslations('appointmentPage');

    return (
        <RouteError
            error={error}
            reset={reset}
            centered={false}
            logMessage="Appointment session route error"
            title={t('errorTitle')}
            description={t('errorDescription')}
            resetLabel={t('retry')}
        />
    );
}
