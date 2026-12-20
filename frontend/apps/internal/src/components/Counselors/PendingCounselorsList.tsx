'use client';

import { Suspense } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ClipboardCheck, Eye, Stethoscope } from 'lucide-react';
import { Button } from '@repo/ui/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@repo/ui/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@repo/ui/components/ui/tabs';
import { cn } from '@repo/ui/lib/utils';
import { PendingCounselorsCardsSkeleton } from '@/components/Counselors/PendingCounselorsSkeleton';
import type { PendingCounselorDto } from '@/lib/api/counselors';
import { formatDate } from '@/lib/format-date';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';
import {
    COUNSELOR_REVIEW_TAB_STATUSES,
    type CounselorReviewTabStatus,
} from '@/validation/counselor-review';

const TAB_META: Record<
    CounselorReviewTabStatus,
    {
        label: string;
        emptyTitle: string;
        emptyDescription: string;
        badgeClassName: string;
    }
> = {
    PENDING: {
        label: 'Pending',
        emptyTitle: 'No pending counselor applications',
        emptyDescription: 'New submissions awaiting review will appear here.',
        badgeClassName: 'bg-warning-lighter text-warning',
    },
    RESUBMIT: {
        label: 'Resubmit',
        emptyTitle: 'No applications awaiting resubmission',
        emptyDescription: 'Counselors asked to update and resubmit their application appear here.',
        badgeClassName: 'bg-warning-lighter text-warning',
    },
    REJECTED: {
        label: 'Rejected',
        emptyTitle: 'No rejected applications',
        emptyDescription: 'Rejected counselor applications will appear here.',
        badgeClassName: 'bg-destructive/10 text-destructive',
    },
};

type Props = {
    status: CounselorReviewTabStatus;
};

function PendingCounselorsList({ status }: Props) {
    const router = useRouter();

    return (
        <Tabs
            value={status}
            onValueChange={(value) => {
                const nextStatus = value as CounselorReviewTabStatus;
                router.push(
                    nextStatus === 'PENDING'
                        ? routes.counselors
                        : `${routes.counselors}?status=${nextStatus}`,
                );
            }}
        >
            <TabsList>
                {COUNSELOR_REVIEW_TAB_STATUSES.map((tabStatus) => (
                    <TabsTrigger key={tabStatus} value={tabStatus}>
                        {TAB_META[tabStatus].label}
                    </TabsTrigger>
                ))}
            </TabsList>

            <TabsContent value={status}>
                <Suspense fallback={<PendingCounselorsCardsSkeleton />}>
                    <CounselorsListContent status={status} />
                </Suspense>
            </TabsContent>
        </Tabs>
    );
}

function CounselorsListContent({ status }: { status: CounselorReviewTabStatus }) {
    const trpc = useTRPC();
    const { data: counselors } = useSuspenseQuery(trpc.counselors.pending.queryOptions({ status }));
    const meta = TAB_META[status];

    if (counselors.length === 0) {
        return (
            <Card size="sm">
                <CardContent className="flex flex-col items-center gap-2 py-8 text-center">
                    <ClipboardCheck className="text-muted-foreground size-8" aria-hidden />
                    <p className="font-medium">{meta.emptyTitle}</p>
                    <p className="text-muted-foreground text-sm">{meta.emptyDescription}</p>
                </CardContent>
            </Card>
        );
    }

    return (
        <ul className="grid gap-3">
            {counselors.map((counselor) => (
                <li key={counselor.id}>
                    <PendingCounselorCard counselor={counselor} status={status} />
                </li>
            ))}
        </ul>
    );
}

function PendingCounselorCard({
    counselor,
    status,
}: {
    counselor: PendingCounselorDto;
    status: CounselorReviewTabStatus;
}) {
    const fullName = `${counselor.users.first_name} ${counselor.users.last_name}`.trim();
    const isPending = status === 'PENDING';

    return (
        <Card size="sm">
            <CardHeader className="border-sidebar-border border-b">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <CardTitle className="flex flex-wrap items-center gap-2">
                            <Stethoscope className="text-muted-foreground size-4" aria-hidden />
                            {fullName}
                            <span
                                className={cn(
                                    'rounded-md px-1.5 py-0.5 text-xs font-medium',
                                    TAB_META[status].badgeClassName,
                                )}
                            >
                                {counselor.review_status}
                            </span>
                        </CardTitle>
                        <CardDescription className="mt-1">{counselor.users.email}</CardDescription>
                    </div>

                    <Button
                        className="bg-neutral hover:bg-neutral-light h-10 shrink-0 gap-2 px-4 py-2 text-white"
                        nativeButton={false}
                        render={<Link href={routes.counselor(counselor.id)} />}
                    >
                        {isPending ? (
                            <ClipboardCheck className="size-4" aria-hidden />
                        ) : (
                            <Eye className="size-4" aria-hidden />
                        )}
                        {isPending ? 'Review' : 'View'}
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 pt-3 text-xs">
                {counselor.users.city && <span>City: {counselor.users.city}</span>}
                {counselor.exp_years != null && <span>{counselor.exp_years} yrs experience</span>}
                {counselor.price != null && <span>{Number(counselor.price)} MAD / session</span>}
                <span>Applied {formatDate(counselor.users.created_at)}</span>
            </CardContent>
        </Card>
    );
}

export { PendingCounselorsList };
