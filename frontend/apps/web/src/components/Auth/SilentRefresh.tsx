'use client';

import { useMutation } from '@tanstack/react-query';
import { useEffect, useEffectEvent } from 'react';
import { refreshSessionSingleFlight } from '@repo/api/auth/client-refresh';
import { useRouter } from '@/i18n/navigation';
import { AUTH_REFRESH_PATH } from '@/lib/constants';
import { useTRPC } from '@/trpc/client';

/**
 * Client recovery when RSC lacks a valid access JWT.
 * Single-flight refresh via same-origin rewrite → mirror access cookie → `router.refresh()`.
 * On failure: `auth.signOut` → sign-in.
 */
function SilentRefresh() {
    const router = useRouter();
    const trpc = useTRPC();
    const setAccessToken = useMutation(trpc.auth.setAccessToken.mutationOptions());
    const signOut = useMutation(trpc.auth.signOut.mutationOptions());

    const recover = useEffectEvent(async () => {
        try {
            await refreshSessionSingleFlight({
                refreshPath: AUTH_REFRESH_PATH,
                persistToken: async (token) => {
                    await setAccessToken.mutateAsync({ token });
                },
            });
            router.refresh();
        } catch {
            try {
                await signOut.mutateAsync();
            } catch {
                // Cookie clear is best-effort before redirect.
            }
            router.replace('/signin');
        }
    });

    useEffect(() => {
        void recover();
    }, []);

    return null;
}

export { SilentRefresh };
