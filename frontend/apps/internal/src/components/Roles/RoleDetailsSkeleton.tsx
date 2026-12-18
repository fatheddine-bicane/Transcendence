import { Skeleton } from '@repo/ui/components/ui/skeleton';

function PermissionGroupSkeleton({ rows = 4 }: { rows?: number }) {
    return (
        <div className="border-border min-w-0 space-y-2 rounded-xl border p-4">
            <Skeleton className="h-4 w-16 sm:w-20" />
            {Array.from({ length: rows }, (_, index) => (
                <div key={index} className="flex min-w-0 items-center gap-1.5">
                    <Skeleton className="size-4 shrink-0 rounded-[2.5px]" />
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <Skeleton className="h-4 w-24 shrink-0 sm:w-28" />
                        <Skeleton className="h-4 min-w-0 flex-1 basis-32 sm:max-w-48" />
                    </div>
                </div>
            ))}
        </div>
    );
}

function PermissionCatalogSkeleton() {
    return (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <PermissionGroupSkeleton rows={4} />
            <PermissionGroupSkeleton rows={4} />
            <PermissionGroupSkeleton rows={1} />
            <PermissionGroupSkeleton rows={2} />
            <PermissionGroupSkeleton rows={3} />
            <PermissionGroupSkeleton rows={4} />
        </div>
    );
}

function RoleFormSkeleton() {
    return (
        <div className="flex w-full max-w-6xl flex-col gap-4">
            <div className="space-y-2">
                <Skeleton className="h-4 w-14" />
                <Skeleton className="h-9 w-full rounded-lg" />
            </div>
            <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-9 w-full rounded-lg" />
            </div>

            <div className="space-y-4">
                <Skeleton className="h-5 w-28" />
                <PermissionCatalogSkeleton />
            </div>

            <div className="border-border mt-2 flex flex-wrap items-center gap-3 border-t pt-5">
                <Skeleton className="h-9 w-full max-w-36 rounded-lg sm:w-36" />
            </div>
        </div>
    );
}

function RoleDetailsSkeleton() {
    return (
        <div className="space-y-4" aria-busy="true" aria-label="Loading role">
            <div className="space-y-2">
                <Skeleton className="h-8 w-32 sm:w-40" />
                <Skeleton className="h-4 w-full max-w-md" />
            </div>

            <RoleFormSkeleton />
        </div>
    );
}

export { PermissionCatalogSkeleton, RoleDetailsSkeleton, RoleFormSkeleton };
