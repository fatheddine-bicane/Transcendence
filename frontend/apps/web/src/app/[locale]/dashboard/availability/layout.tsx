import type { ReactNode } from 'react';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { getValidAccessToken, isCounselorAccessToken } from '@/lib/api/auth';
import { routes } from '@/lib/routes';
import { getQueryClient, trpc } from '@/trpc/server';

async function AvailabilityLayout({ children }: { children: ReactNode }) {
    const accessToken = await getValidAccessToken();
    if (!accessToken) {
        return null;
    }

    if (!isCounselorAccessToken(accessToken)) {
        redirect({ href: routes.dashboard, locale: await getLocale() });
    }

    const queryClient = getQueryClient();
    const review = await queryClient.query(trpc.counselors.myReview.queryOptions());
    if (review.review_status !== 'APPROVED') {
        redirect({ href: routes.dashboard, locale: await getLocale() });
    }

    return children;
}

export default AvailabilityLayout;
