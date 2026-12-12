'use client';

import { RouteError } from '@/components/RouteError';

type Props = {
    error: Error;
    reset(): void;
};

export default function UsersError({ error, reset }: Props) {
    return (
        <RouteError
            error={error}
            reset={reset}
            centered={false}
            logMessage="Users list route error"
            title="Unable to load users"
            description="We couldn't load the users list. You can try again."
            resetLabel="Try again"
        />
    );
}
