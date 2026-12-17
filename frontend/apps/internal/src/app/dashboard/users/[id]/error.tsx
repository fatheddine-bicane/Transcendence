'use client';

import Link from 'next/link';
import { RouteError } from '@/components/RouteError';
import { routes } from '@/lib/routes';

type Props = {
    error: Error;
    reset(): void;
};

export default function UserDetailsError({ error, reset }: Props) {
    return (
        <RouteError
            error={error}
            reset={reset}
            centered={false}
            logMessage="User details route error"
            description="We couldn't load this user. You can try again or return to the users list."
            secondaryAction={
                <Link href={routes.users} className="text-primary underline underline-offset-2">
                    Back to Users
                </Link>
            }
        />
    );
}
