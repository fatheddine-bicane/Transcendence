import { Suspense, type ReactNode } from 'react';
import { RequireAccessSkeleton } from '@/components/Auth/RequireAccessSkeleton';
import { SilentLogout } from '@/components/Auth/SilentLogout';
import { SilentRefresh } from '@/components/Auth/SilentRefresh';
import { getValidAccessToken, isWebAccessToken } from '@/lib/api/auth';

type RequireAccessProps = {
    children: ReactNode;
    fallback?: ReactNode;
};

async function RequireAccessGate({ children }: { children: ReactNode }) {
    const accessToken = await getValidAccessToken();

    if (!accessToken) {
        return <SilentRefresh />;
    }

    if (!isWebAccessToken(accessToken)) {
        return <SilentLogout />;
    }

    return children;
}

/**
 * RSC gate: valid patient/counselor access cookie → children;
 * missing/expired → SilentRefresh; wrong user_type → SilentLogout.
 * Wraps the cookie/`Date.now()` check in Suspense for Cache Components.
 */
function RequireAccess({ children, fallback = <RequireAccessSkeleton /> }: RequireAccessProps) {
    return (
        <Suspense fallback={fallback}>
            <RequireAccessGate>{children}</RequireAccessGate>
        </Suspense>
    );
}

export { RequireAccess };
export type { RequireAccessProps };
