'use client';

import { useEffect } from 'react';
import { useClientLogger } from '@/lib/client-logger';

type Props = {
    error: Error;
    reset(): void;
};

export default function Error({ error, reset }: Props) {
    const clientLog = useClientLogger();

    useEffect(() => {
        clientLog.error(
            {
                error_name: error.name,
                error_message: error.message,
                stack: error.stack,
                route: location.pathname,
            },
            'Route error',
        );
    }, [clientLog, error]);

    return (
        <main className="flex size-full flex-col items-center justify-center gap-4">
            <h1 className="text-2xl font-semibold">Something went wrong!</h1>

            <div>
                <p className="mt-4">We&apos;ve unfortunately encountered an error.</p>
                <p className="mt-4">
                    You can try to{' '}
                    <button
                        className="text-primary underline underline-offset-2"
                        onClick={reset}
                        type="button"
                    >
                        reload the page
                    </button>{' '}
                    you were visiting.
                </p>
            </div>
        </main>
    );
}
