'use client';

import { useEffect, type ReactNode } from 'react';
import { cn } from '@repo/ui/lib/utils';
import { useClientLogger } from '@/lib/client-logger';

type RouteErrorProps = {
    error: Error;
    reset(): void;
    logMessage?: string;
    title?: string;
    description?: ReactNode;
    resetLabel?: string;
    secondaryAction?: ReactNode;
    /** When false, content is left-aligned for nested layouts. Default: centered full page. */
    centered?: boolean;
};

function RouteError({
    error,
    reset,
    logMessage = 'Route error',
    title = 'Something went wrong!',
    description,
    resetLabel = 'Try again',
    secondaryAction,
    centered = true,
}: RouteErrorProps) {
    const clientLog = useClientLogger();

    useEffect(() => {
        clientLog.error(
            {
                error_name: error.name,
                error_message: error.message,
                stack: error.stack,
                route: location.pathname,
            },
            logMessage,
        );
    }, [clientLog, error, logMessage]);

    const hasCustomCopy = description != null;

    return (
        <main
            className={cn(
                'flex flex-col gap-4',
                centered ? 'size-full items-center justify-center' : 'max-w-lg',
            )}
        >
            <h1 className="font-jakarta text-2xl font-semibold tracking-tight">{title}</h1>

            {hasCustomCopy ? (
                <>
                    <div className="text-muted-foreground text-sm">{description}</div>
                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            className="text-primary underline underline-offset-2"
                            onClick={reset}
                            type="button"
                        >
                            {resetLabel}
                        </button>
                        {secondaryAction}
                    </div>
                </>
            ) : (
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
            )}
        </main>
    );
}

export { RouteError };
export type { RouteErrorProps };
