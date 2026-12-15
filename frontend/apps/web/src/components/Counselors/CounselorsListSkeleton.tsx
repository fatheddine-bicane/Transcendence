import { Skeleton } from '@repo/ui/components/ui/skeleton';

function CounselorCardSkeleton() {
    return (
        <article className="border-sidebar-border flex h-full flex-col justify-between rounded-2xl border bg-white p-5 shadow-[0px_2px_8px_-2px_#1f29370a]">
            <div className="flex flex-col gap-3 pb-5">
                <div className="flex items-center gap-3.5">
                    <Skeleton className="size-16 shrink-0 rounded-full" />
                    <div className="min-w-0 flex-1 space-y-2">
                        <Skeleton className="h-5 w-44 rounded-full" />
                        <Skeleton className="h-5 w-36" />
                        <Skeleton className="h-4 w-28" />
                    </div>
                </div>

                <Skeleton className="h-4 w-28" />

                <div className="flex flex-wrap gap-1.5">
                    <Skeleton className="h-6 w-16 rounded-lg" />
                    <Skeleton className="h-6 w-14 rounded-lg" />
                    <Skeleton className="h-6 w-20 rounded-lg" />
                </div>

                <div className="flex flex-wrap gap-1.5">
                    <Skeleton className="h-5.5 w-24 rounded-full" />
                    <Skeleton className="h-5.5 w-28 rounded-full" />
                    <Skeleton className="h-5.5 w-32 rounded-full" />
                </div>

                <div className="space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-4/5" />
                </div>
            </div>

            <div className="border-sidebar-border flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                <Skeleton className="h-6 w-36" />
                <div className="flex items-center gap-3">
                    <Skeleton className="h-10 w-14" />
                    <Skeleton className="h-12 w-20 rounded-xl" />
                </div>
            </div>
        </article>
    );
}

function CounselorsFiltersSkeleton() {
    return (
        <div className="border-sidebar-border space-y-5 rounded-2xl border bg-white p-5 shadow-[0px_2px_8px_-2px_#1f29370a]">
            <div className="flex flex-col gap-3 sm:flex-row">
                <Skeleton className="h-12 min-w-0 flex-1 rounded-xl" />
                <Skeleton className="h-12 w-full rounded-xl sm:w-64" />
                <Skeleton className="h-12 w-full rounded-xl sm:w-44" />
                <Skeleton className="h-12 w-28 shrink-0 rounded-xl" />
            </div>

            <div className="border-sidebar-border space-y-3 border-t pt-5">
                {Array.from({ length: 3 }).map((_, row) => (
                    <div key={row} className="flex flex-wrap items-center gap-2">
                        <Skeleton className="h-3.5 w-23.5" />
                        <Skeleton className="h-8 w-28 rounded-full" />
                        <Skeleton className="h-8 w-20 rounded-full" />
                        <Skeleton className="h-8 w-24 rounded-full" />
                        <Skeleton className="h-8 w-16 rounded-full" />
                    </div>
                ))}
            </div>
        </div>
    );
}

function CounselorsListSkeleton() {
    return (
        <div className="space-y-6">
            <CounselorsFiltersSkeleton />

            <Skeleton className="h-4 w-48" />

            <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, index) => (
                    <li key={index}>
                        <CounselorCardSkeleton />
                    </li>
                ))}
            </ul>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <Skeleton className="h-4 w-56" />
                <div className="flex gap-2">
                    <Skeleton className="h-9 w-24 rounded-lg" />
                    <Skeleton className="h-9 w-24 rounded-lg" />
                </div>
            </div>
        </div>
    );
}

export { CounselorsListSkeleton };
