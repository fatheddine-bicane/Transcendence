import { Skeleton } from '@repo/ui/components/ui/skeleton';

function CounselorDetailsSkeleton() {
    return (
        <div className="flex flex-col gap-5">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-40 w-full rounded-2xl" />
            <div className="grid gap-6 lg:grid-cols-12">
                <div className="flex flex-col gap-8 lg:col-span-8">
                    <Skeleton className="h-48 w-full rounded-2xl" />
                    <Skeleton className="h-32 w-full rounded-2xl" />
                    <Skeleton className="h-56 w-full rounded-2xl" />
                    <Skeleton className="h-40 w-full rounded-2xl" />
                </div>
                <div className="flex flex-col gap-5 lg:col-span-4">
                    <Skeleton className="h-72 w-full rounded-2xl" />
                    <Skeleton className="h-40 w-full rounded-2xl" />
                    <Skeleton className="h-36 w-full rounded-2xl" />
                </div>
            </div>
        </div>
    );
}

export { CounselorDetailsSkeleton };
