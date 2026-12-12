import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';
import { logger } from '@/lib/logger.server';

export type AuthMe = {
    id: number;
    userType: string;
    role: string | null;
    permissions: string[];
};

async function authMe(accessToken: string) {
    return apiFetchAuth<AuthMe>(
        '/auth/me',
        { method: 'GET', logger, caller: 'internal.auth.me' },
        accessToken,
    );
}

export { authMe };
