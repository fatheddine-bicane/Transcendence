import { Skeleton } from '@repo/ui/components/ui/skeleton';

function CounselorSlotsManagerSkeleton() {
    return (
        <div className="flex flex-col gap-6">
            <div className="border-sidebar-border rounded-2xl border bg-white p-6 sm:p-8">
                <Skeleton className="mb-2 h-7 w-48" />
                <Skeleton className="mb-6 h-4 w-full max-w-md" />
                <div className="mb-4 grid gap-4 sm:grid-cols-2">
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                </div>
                <Skeleton className="h-10 w-36" />
            </div>
            <div className="border-sidebar-border rounded-2xl border bg-white p-6 sm:p-8">
                <Skeleton className="mb-2 h-7 w-40" />
                <Skeleton className="mb-6 h-4 w-72" />
                <div className="flex flex-col gap-3">
                    <Skeleton className="h-16 w-full rounded-xl" />
                    <Skeleton className="h-16 w-full rounded-xl" />
                </div>
            </div>
        </div>
    );
}

export { CounselorSlotsManagerSkeleton };
