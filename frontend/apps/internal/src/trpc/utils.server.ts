import 'server-only';

import { TRPCClientError } from '@trpc/client';
import { TRPCError } from '@trpc/server';

function isNotFoundError(error: unknown) {
    if (error instanceof TRPCError) {
        return error.code === 'NOT_FOUND';
    }
    if (error instanceof TRPCClientError) {
        return error.data?.code === 'NOT_FOUND';
    }
    return false;
}

export { isNotFoundError };
