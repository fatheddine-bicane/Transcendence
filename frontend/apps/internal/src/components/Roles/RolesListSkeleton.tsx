import { Card, CardContent, CardHeader } from '@repo/ui/components/ui/card';
import { Skeleton } from '@repo/ui/components/ui/skeleton';

function RoleCardSkeleton() {
    return (
        <li>
            <Card size="sm" className="shadow-sm">
                <CardHeader className="border-border border-b">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                                <Skeleton className="size-4 shrink-0" />
                                <Skeleton className="h-5 w-24 sm:w-28" />
                                <Skeleton className="h-5 w-14 rounded-md" />
                            </div>
                            <Skeleton className="h-4 w-full max-w-xs" />
                        </div>
                        <Skeleton className="h-10 w-24 shrink-0 rounded-lg" />
                    </div>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-x-4 gap-y-1 pt-3">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-3 w-28 sm:w-36" />
                </CardContent>
            </Card>
        </li>
    );
}

function RolesListSkeleton({ count = 5 }: { count?: number }) {
    return (
        <div className="space-y-4" aria-busy="true" aria-label="Loading roles">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-2">
                    <Skeleton className="h-8 w-24" />
                    <Skeleton className="h-4 w-full max-w-md" />
                </div>
                <Skeleton className="h-8 w-32 shrink-0 rounded-lg" />
            </div>

            <ul className="grid gap-3">
                {Array.from({ length: count }, (_, index) => (
                    <RoleCardSkeleton key={index} />
                ))}
            </ul>
        </div>
    );
}

export { RolesListSkeleton };
