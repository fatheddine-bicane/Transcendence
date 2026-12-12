'use client';

import Link from 'next/link';
import { RouteError } from '@/components/RouteError';
import { routes } from '@/lib/routes';

type Props = {
    error: Error;
    reset(): void;
};

export default function NewRoleError({ error, reset }: Props) {
    return (
        <RouteError
            error={error}
            reset={reset}
            centered={false}
            logMessage="Create role route error"
            title="Unable to create role"
            description="Something went wrong loading the create role page. You can try again or return to the roles list."
            resetLabel="Try again"
            secondaryAction={
                <Link href={routes.roles} className="text-primary underline underline-offset-2">
                    Back to Roles
                </Link>
            }
        />
    );
}
