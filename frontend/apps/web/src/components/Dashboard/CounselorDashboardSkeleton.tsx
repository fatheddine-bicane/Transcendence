import { Skeleton } from '@repo/ui/components/ui/skeleton';

function CounselorDashboardSkeleton() {
    return (
        <div className="flex flex-col gap-8 pb-8">
            <div className="border-sidebar-border rounded-2xl border bg-white p-6 sm:p-8">
                <Skeleton className="mb-3 h-6 w-64" />
                <Skeleton className="mb-2 h-9 w-80" />
                <Skeleton className="h-5 w-full max-w-xl" />
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
                <Skeleton className="h-36 w-full rounded-2xl" />
                <Skeleton className="h-36 w-full rounded-2xl" />
            </div>
            <div className="grid gap-6 lg:grid-cols-12">
                <div className="flex flex-col gap-6 lg:col-span-8">
                    <Skeleton className="h-64 w-full rounded-2xl" />
                    <Skeleton className="h-56 w-full rounded-2xl" />
                </div>
                <div className="flex flex-col gap-6 lg:col-span-4">
                    <Skeleton className="h-48 w-full rounded-2xl" />
                    <Skeleton className="h-28 w-full rounded-2xl" />
                    <Skeleton className="h-24 w-full rounded-2xl" />
                </div>
            </div>
        </div>
    );
}

export { CounselorDashboardSkeleton };
