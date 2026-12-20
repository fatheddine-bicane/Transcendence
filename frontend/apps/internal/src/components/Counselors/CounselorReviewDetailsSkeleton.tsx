import { Card, CardContent, CardHeader } from '@repo/ui/components/ui/card';
import { Skeleton } from '@repo/ui/components/ui/skeleton';

function CounselorReviewDetailsSkeleton() {
    return (
        <div className="space-y-4" aria-busy="true" aria-label="Loading counselor review">
            <Card size="sm">
                <CardHeader className="border-sidebar-border border-b">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-2">
                            <div className="flex items-center gap-2">
                                <Skeleton className="h-6 w-44" />
                                <Skeleton className="h-5 w-20 rounded-md" />
                            </div>
                            <Skeleton className="h-4 w-56" />
                        </div>
                        <Skeleton className="h-3 w-28" />
                    </div>
                </CardHeader>
                <CardContent className="grid gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-3">
                    {Array.from({ length: 6 }, (_, index) => (
                        <div key={index} className="space-y-1.5">
                            <Skeleton className="h-3 w-24" />
                            <Skeleton className="h-4 w-36" />
                        </div>
                    ))}
                </CardContent>
            </Card>

            <Card size="sm">
                <CardHeader className="space-y-2">
                    <Skeleton className="h-5 w-36" />
                    <Skeleton className="h-4 w-64" />
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex gap-2">
                        <Skeleton className="h-9 w-24 rounded-lg" />
                        <Skeleton className="h-9 w-36 rounded-lg" />
                        <Skeleton className="h-9 w-20 rounded-lg" />
                    </div>
                    <Skeleton className="h-24 w-full rounded-xl" />
                    <div className="flex justify-end">
                        <Skeleton className="h-10 w-32 rounded-lg" />
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

export { CounselorReviewDetailsSkeleton };
