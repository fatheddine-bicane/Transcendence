import { Skeleton } from '@repo/ui/components/ui/skeleton';

function UsersListSkeleton() {
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-2">
                    <Skeleton className="h-8 w-32" />
                    <Skeleton className="h-4 w-64" />
                </div>
                <Skeleton className="h-10 w-28" />
            </div>
            <div className="bg-background overflow-hidden rounded-2xl border shadow-sm">
                <div className="space-y-0 p-2">
                    {Array.from({ length: 6 }).map((_, index) => (
                        <Skeleton key={index} className="mb-2 h-12 w-full last:mb-0" />
                    ))}
                </div>
            </div>
        </div>
    );
}

export { UsersListSkeleton };
