'use client';

import { RouteError } from '@/components/RouteError';

type Props = {
    error: Error;
    reset(): void;
};

export default function CounselorsError({ error, reset }: Props) {
    return (
        <RouteError
            error={error}
            reset={reset}
            centered={false}
            logMessage="Pending counselors list route error"
            title="Unable to load counselor applications"
            description="We couldn't load the pending counselor applications. You can try again."
            resetLabel="Try again"
        />
    );
}
