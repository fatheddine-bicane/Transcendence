import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { caller } from '@/trpc/server';

type RequireVerifiedProps = {
    children: React.ReactNode;
};

async function RequireVerified({ children }: RequireVerifiedProps) {
    const me = await caller.auth.me();
    if (!me.emailVerified) {
        redirect({ href: '/verify-email', locale: await getLocale() });
    }

    return children;
}

export { RequireVerified };
export type { RequireVerifiedProps };
