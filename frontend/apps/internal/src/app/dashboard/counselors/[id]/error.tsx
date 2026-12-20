'use client';

import { RouteError } from '@/components/RouteError';

type Props = {
    error: Error;
    reset(): void;
};

export default function CounselorReviewError({ error, reset }: Props) {
    return (
        <RouteError
            error={error}
            reset={reset}
            centered={false}
            logMessage="Counselor review detail route error"
            title="Unable to load counselor application"
            description="We couldn't load this counselor application. You can try again."
            resetLabel="Try again"
        />
    );
}
