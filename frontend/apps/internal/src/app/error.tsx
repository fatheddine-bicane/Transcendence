'use client';

import { RouteError } from '@/components/RouteError';

type Props = {
    error: Error;
    reset(): void;
};

export default function Error({ error, reset }: Props) {
    return <RouteError error={error} reset={reset} />;
}
