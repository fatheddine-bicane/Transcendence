'use client';

import { RouteError } from '@/components/RouteError';

type Props = {
    error: Error;
    reset(): void;
};

export default function ProfileError({ error, reset }: Props) {
    return (
        <RouteError
            error={error}
            reset={reset}
            centered={false}
            logMessage="Profile route error"
            title="Unable to load profile"
            description="We couldn't load your profile right now. You can try again."
            resetLabel="Try again"
        />
    );
}
