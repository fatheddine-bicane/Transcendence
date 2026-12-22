'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { CounselorCard } from '@/components/Counselors/CounselorCard';
import { CounselorsFilters } from '@/components/Counselors/CounselorsFilters';
import { SuggestedMatches } from '@/components/Counselors/SuggestedMatches';
import { Pagination } from '@/components/Pagination';
import { SelectPageSize } from '@/components/ui/SelectPageSize';
import { useRouter } from '@/i18n/navigation';
import { shouldShowSuggestedMatches } from '@/lib/matching';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';
import type { ListCounselorsInput } from '@/validation/list-counselors';

type CounselorsListProps = {
    filters: ListCounselorsInput;
    canViewSuggestions?: boolean;
};

function CounselorsList({ filters, canViewSuggestions = true }: CounselorsListProps) {
    const t = useTranslations('counselorsPage');
    const tFilters = useTranslations('counselorsPage.filters');
    const router = useRouter();
    const trpc = useTRPC();
    const { data } = useSuspenseQuery(trpc.counselors.list.queryOptions(filters));
    const showMatches = canViewSuggestions && shouldShowSuggestedMatches(filters);

    return (
        <div className="space-y-6">
            <CounselorsFilters filters={filters} />

            {showMatches && <SuggestedMatches />}

            <p className="text-muted-foreground text-sm">
                {t('results', {
                    shown: data.counselors.length,
                    total: data.total,
                })}
            </p>

            {data.counselors.length === 0 ? (
                <p className="text-muted-foreground rounded-2xl border border-dashed py-16 text-center text-sm">
                    {t('empty')}
                </p>
            ) : (
                <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                    {data.counselors.map((counselor) => (
                        <li key={counselor.counselorId}>
                            <CounselorCard counselor={counselor} />
                        </li>
                    ))}
                </ul>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
                <SelectPageSize
                    value={filters.pageSize}
                    label={tFilters('pageSize')}
                    optionLabel={(count) => tFilters('pageSizeOption', { count })}
                    onValueChange={(value) => {
                        router.replace(
                            routes.counselorsList({
                                ...filters,
                                pageSize: value,
                                page: 1,
                            }),
                            { scroll: false },
                        );
                    }}
                />

                <Pagination
                    page={data.page}
                    totalPages={data.totalPages}
                    summary={t('pageSummary', {
                        page: data.page,
                        totalPages: data.totalPages,
                        total: data.total,
                    })}
                    hrefForPage={(page) => routes.counselorsList({ ...filters, page })}
                />
            </div>
        </div>
    );
}

export { CounselorsList };
