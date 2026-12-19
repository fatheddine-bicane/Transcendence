import { CounselorSlotsManagerSkeleton } from '@/components/Dashboard/CounselorSlotsManagerSkeleton';

function AvailabilityLoading() {
    return (
        <main className="flex flex-1 flex-col gap-6">
            <div className="flex flex-col gap-2">
                <div className="bg-muted h-9 w-56 animate-pulse rounded-md" />
                <div className="bg-muted h-5 w-full max-w-xl animate-pulse rounded-md" />
            </div>
            <CounselorSlotsManagerSkeleton />
        </main>
    );
}

export default AvailabilityLoading;
