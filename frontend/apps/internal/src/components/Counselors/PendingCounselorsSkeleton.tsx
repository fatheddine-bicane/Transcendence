import { Card, CardContent, CardHeader } from '@repo/ui/components/ui/card';
import { Skeleton } from '@repo/ui/components/ui/skeleton';

function PendingCounselorCardSkeleton() {
    return (
        <li>
            <Card size="sm" className="shadow-sm">
                <CardHeader className="border-border border-b">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <Skeleton className="size-4 shrink-0" />
                                <Skeleton className="h-5 w-36" />
                                <Skeleton className="h-5 w-16 rounded-md" />
                            </div>
                            <Skeleton className="h-4 w-52" />
                        </div>
                        <Skeleton className="h-10 w-24 shrink-0 rounded-lg" />
                    </div>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-x-4 gap-y-1 pt-3">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-3 w-28" />
                    <Skeleton className="h-3 w-24" />
                </CardContent>
            </Card>
        </li>
    );
}

function PendingCounselorsCardsSkeleton({ count = 4 }: { count?: number }) {
    return (
        <ul className="grid gap-3" aria-busy="true" aria-label="Loading counselor applications">
            {Array.from({ length: count }, (_, index) => (
                <PendingCounselorCardSkeleton key={index} />
            ))}
        </ul>
    );
}

function PendingCounselorsSkeleton({ count = 4 }: { count?: number }) {
    return (
        <div className="space-y-4" aria-busy="true" aria-label="Loading pending counselors">
            <div className="space-y-2">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-4 w-full max-w-md" />
            </div>

            <Skeleton className="h-10 w-72 rounded-xl" />

            <PendingCounselorsCardsSkeleton count={count} />
        </div>
    );
}

export { PendingCounselorsCardsSkeleton, PendingCounselorsSkeleton };
