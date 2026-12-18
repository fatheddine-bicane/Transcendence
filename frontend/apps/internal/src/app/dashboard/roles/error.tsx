'use client';

import { RouteError } from '@/components/RouteError';

type Props = {
    error: Error;
    reset(): void;
};

export default function RolesError({ error, reset }: Props) {
    return (
        <RouteError
            error={error}
            reset={reset}
            centered={false}
            logMessage="Roles list route error"
            title="Unable to load roles"
            description="We couldn't load the roles list. You can try again."
            resetLabel="Try again"
        />
    );
}
