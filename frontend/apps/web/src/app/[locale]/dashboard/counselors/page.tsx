import { CounselorsList } from '@/components/Counselors/CounselorsList';
import { SUGGESTIONS_LIMIT } from '@/lib/matching';
import { getQueryClient, HydrateClient, trpc } from '@/trpc/server';
import { listCounselorsInputSchema } from '@/validation/list-counselors';

type CounselorsPageProps = {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function CounselorsPage({ searchParams }: CounselorsPageProps) {
    const queryClient = getQueryClient();
    const filters = listCounselorsInputSchema.parse(await searchParams);

    await Promise.all([
        queryClient.query(trpc.counselors.list.queryOptions(filters)),
        queryClient.query(
            trpc.matching.suggestions.queryOptions({ limit: SUGGESTIONS_LIMIT }),
        ),
        queryClient.query(trpc.catalog.specialties.queryOptions()),
        queryClient.query(trpc.catalog.languages.queryOptions()),
    ]);

    return (
        <HydrateClient>
            <CounselorsList filters={filters} />
        </HydrateClient>
    );
}

export default CounselorsPage;
