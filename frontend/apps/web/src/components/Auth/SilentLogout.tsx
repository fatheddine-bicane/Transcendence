'use client';

import { useMutation } from '@tanstack/react-query';
import { useEffect, useEffectEvent } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useTRPC } from '@/trpc/client';

/**
 * Client handoff when the access JWT is the wrong user_type for this portal.
 * Clears auth cookies via `auth.signOut`, then sends the user to sign-in.
 */
function SilentLogout() {
    const router = useRouter();
    const trpc = useTRPC();
    const signOut = useMutation(trpc.auth.signOut.mutationOptions());

    const logout = useEffectEvent(async () => {
        try {
            await signOut.mutateAsync();
        } catch {
            // Cookie clear is best-effort before redirect.
        }
        router.replace('/signin');
    });

    useEffect(() => {
        void logout();
    }, []);

    return null;
}

export { SilentLogout };
