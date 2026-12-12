import { TRPCClientError } from '@trpc/client';

const GENERIC_ERROR = 'Something went wrong. Please try again.';

function getClientErrorMessage(error: unknown, fallback = GENERIC_ERROR) {
    return error instanceof TRPCClientError ? error.message : fallback;
}

export { getClientErrorMessage, GENERIC_ERROR };
