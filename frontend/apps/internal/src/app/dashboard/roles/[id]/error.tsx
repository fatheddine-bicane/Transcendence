'use client';

import Link from 'next/link';
import { RouteError } from '@/components/RouteError';
import { routes } from '@/lib/routes';

type Props = {
    error: Error;
    reset(): void;
};

export default function RoleDetailsError({ error, reset }: Props) {
    return (
        <RouteError
            error={error}
            reset={reset}
            centered={false}
            logMessage="Role details route error"
            description="We couldn't load this role. You can try again or return to the roles list."
            secondaryAction={
                <Link href={routes.roles} className="text-primary underline underline-offset-2">
                    Back to Roles
                </Link>
            }
        />
    );
}
