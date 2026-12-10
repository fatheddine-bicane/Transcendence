import 'server-only';

import { apiFetchAuth } from '@repo/api/fetch';

export type AuthMe = {
    id: number;
    userType: string;
    role: string | null;
    permissions: string[];
};

async function authMe(accessToken: string) {
    return apiFetchAuth<AuthMe>('/auth/me', { method: 'GET' }, accessToken);
}

export { authMe };
