import { CounselorsList } from '@/components/Counselors/CounselorsList';
import { CounselorsPageHeader } from '@/components/Counselors/CounselorsPageHeader';
import { getValidAccessToken, isPatientAccessToken } from '@/lib/api/auth';
import { SUGGESTIONS_LIMIT, shouldShowSuggestedMatches } from '@/lib/matching';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';
import { listCounselorsInputSchema } from '@/validation/list-counselors';

type CounselorsPageProps = {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function CounselorsPage({ searchParams }: CounselorsPageProps) {
    const queryClient = getQueryClient();
    const [filters, accessToken] = await Promise.all([
        searchParams.then((raw) => listCounselorsInputSchema.parse(raw)),
        getValidAccessToken(),
    ]);
    const isPatient = accessToken != null && isPatientAccessToken(accessToken);
    const showMatches = isPatient && shouldShowSuggestedMatches(filters);

    const prefetches: Promise<unknown>[] = [
        queryClient.query(trpc.counselors.list.queryOptions(filters)),
        queryClient.query(trpc.catalog.specialties.queryOptions()),
        queryClient.query(trpc.catalog.languages.queryOptions()),
    ];

    if (showMatches) {
        prefetches.push(
            queryClient.query(trpc.matching.suggestions.queryOptions({ limit: SUGGESTIONS_LIMIT })),
        );
    }

    await Promise.all(prefetches);

    return (
        <HydrateClient>
            <div className="space-y-6">
                <CounselorsPageHeader />
                <CounselorsList filters={filters} canViewSuggestions={isPatient} />
            </div>
        </HydrateClient>
    );
}

export default CounselorsPage;
