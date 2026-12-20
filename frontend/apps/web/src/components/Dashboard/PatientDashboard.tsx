import { PatientDashboardContent } from '@/components/Dashboard/PatientDashboardContent';
import { SUGGESTIONS_LIMIT } from '@/lib/matching';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';

async function PatientDashboard() {
    const queryClient = getQueryClient();
    const preferences = await queryClient.query(trpc.patients.preferences.queryOptions());

    await queryClient.query(trpc.appointments.mine.queryOptions());

    if (preferences.primaryConcernId != null) {
        await queryClient.query(
            trpc.matching.suggestions.queryOptions({ limit: SUGGESTIONS_LIMIT }),
        );
    }

    return (
        <HydrateClient>
            <PatientDashboardContent />
        </HydrateClient>
    );
}

export { PatientDashboard };
