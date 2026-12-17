import { Skeleton } from '@repo/ui/components/ui/skeleton';

function UserFormSkeleton() {
    return (
        <div className="flex w-full max-w-xl flex-col gap-4">
            {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="space-y-2">
                    <Skeleton className="h-4 w-20" />
                    <Skeleton className="h-12 w-full rounded-xl" />
                </div>
            ))}
            <Skeleton className="mt-2 h-10 w-36 rounded-xl" />
        </div>
    );
}

function UserDetailsSkeleton() {
    return (
        <div className="space-y-4" aria-busy="true" aria-label="Loading user">
            <div className="space-y-2">
                <Skeleton className="h-8 w-40 sm:w-52" />
                <Skeleton className="h-4 w-full max-w-md" />
            </div>
            <UserFormSkeleton />
        </div>
    );
}

export { UserDetailsSkeleton, UserFormSkeleton };
