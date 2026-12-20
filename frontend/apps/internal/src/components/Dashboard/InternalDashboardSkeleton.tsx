import { Card, CardContent, CardHeader } from '@repo/ui/components/ui/card';
import { Skeleton } from '@repo/ui/components/ui/skeleton';

function InternalDashboardSkeleton() {
    return (
        <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
            <Card>
                <CardHeader className="space-y-3">
                    <Skeleton className="h-6 w-28 rounded-full" />
                    <Skeleton className="h-8 w-64" />
                    <Skeleton className="h-4 w-full max-w-xl" />
                </CardHeader>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }, (_, index) => (
                    <Card key={index} size="sm">
                        <CardContent className="space-y-2 pt-1">
                            <Skeleton className="size-10 rounded-xl" />
                            <Skeleton className="h-4 w-28" />
                            <Skeleton className="h-8 w-16" />
                        </CardContent>
                    </Card>
                ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-8">
                    <Skeleton className="h-64 w-full rounded-2xl" />
                    <Skeleton className="h-64 w-full rounded-2xl" />
                </div>
                <div className="lg:col-span-4">
                    <Skeleton className="h-48 w-full rounded-2xl" />
                </div>
            </div>
        </div>
    );
}

export { InternalDashboardSkeleton };
