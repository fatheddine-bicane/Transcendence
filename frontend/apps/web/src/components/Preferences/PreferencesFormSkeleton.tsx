import { Skeleton } from '@repo/ui/components/ui/skeleton';

function ConcernCardSkeleton() {
    return (
        <div className="border-sidebar-border flex gap-3 rounded-xl border bg-white p-5 shadow-[0px_2px_8px_-2px_#1f29370a]">
            <Skeleton className="size-10 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-2 pe-6">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
            </div>
            <Skeleton className="mt-1 size-5 shrink-0 rounded-md" />
        </div>
    );
}

function PreferencesFormSkeleton() {
    return (
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-8" aria-busy="true">
            <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-3">
                    <Skeleton className="h-5 w-52" />
                    <Skeleton className="h-4 w-40" />
                </div>
                <Skeleton className="h-2 w-full rounded-full" />
            </div>

            <header className="flex flex-col gap-3">
                <Skeleton className="h-10 w-72 sm:w-96" />
                <Skeleton className="h-5 w-full max-w-2xl" />
                <Skeleton className="h-5 w-4/5 max-w-xl" />
            </header>

            <section className="flex flex-col gap-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Skeleton className="h-8 w-72" />
                    <Skeleton className="h-4 w-20" />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {Array.from({ length: 6 }, (_, index) => (
                        <ConcernCardSkeleton key={index} />
                    ))}
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Skeleton className="h-8 w-64" />
                    <Skeleton className="h-4 w-28" />
                </div>
                <div className="flex flex-wrap gap-2">
                    <Skeleton className="h-10 w-36 rounded-full" />
                    <Skeleton className="h-10 w-24 rounded-full" />
                    <Skeleton className="h-10 w-40 rounded-full" />
                    <Skeleton className="h-10 w-28 rounded-full" />
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Skeleton className="h-8 w-64" />
                    <Skeleton className="h-4 w-16" />
                </div>
                <div className="flex flex-wrap gap-2">
                    <Skeleton className="h-10 w-32 rounded-full" />
                    <Skeleton className="h-10 w-24 rounded-full" />
                    <Skeleton className="h-10 w-20 rounded-full" />
                    <Skeleton className="h-10 w-20 rounded-full" />
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Skeleton className="h-8 w-56" />
                    <Skeleton className="h-4 w-16" />
                </div>
                <Skeleton className="h-12 w-full max-w-xs" />
            </section>

            <div className="border-sidebar-border flex flex-wrap items-center justify-between gap-3 border-t pt-6">
                <Skeleton className="h-12 w-28" />
                <div className="flex flex-wrap items-center gap-4">
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-12 w-44" />
                </div>
            </div>
        </div>
    );
}

export { PreferencesFormSkeleton };
