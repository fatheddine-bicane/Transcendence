'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Button } from '@repo/ui/components/ui/button';
import { FEE_BANDS, resolveFeeBandId } from '@/components/Counselors/fee-bands';
import { FilterChip, FilterChipRow } from '@/components/ui/FilterChip';
import { SearchInputDebounced } from '@/components/ui/SearchInput';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { Link, useRouter } from '@/i18n/navigation';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';
import { SORT_BY, SORT_ORDER, type ListCounselorsInput } from '@/validation/list-counselors';

type CounselorsFiltersProps = {
    filters: ListCounselorsInput;
};

function CounselorsFilters({ filters }: CounselorsFiltersProps) {
    const t = useTranslations('counselorsPage.filters');
    const router = useRouter();
    const trpc = useTRPC();
    const { data: specialtiesData } = useSuspenseQuery(trpc.catalog.specialties.queryOptions());
    const { data: languagesData } = useSuspenseQuery(trpc.catalog.languages.queryOptions());

    const activeFeeBand = resolveFeeBandId(filters.minPrice, filters.maxPrice);

    return (
        <div className="border-sidebar-border space-y-5 rounded-2xl border bg-white p-5 shadow-[0px_2px_8px_-2px_#1f29370a]">
            <div className="flex flex-col gap-3 sm:flex-row">
                <SearchInputDebounced
                    label={t('search')}
                    defaultValue={filters.q ?? ''}
                    placeholder={t('searchPlaceholder')}
                />

                <FilterSelect
                    value={filters.sortBy}
                    label={t('sort')}
                    options={SORT_BY.map((value) => ({
                        value,
                        label: t(`sortBy.${value}`),
                    }))}
                    onValueChange={(value) => {
                        router.replace(
                            routes.counselorsList({
                                ...filters,
                                sortBy: value,
                                page: 1,
                            }),
                            { scroll: false },
                        );
                    }}
                />

                <FilterSelect
                    value={filters.sortOrder}
                    label={t('sortOrderLabel')}
                    className="sm:w-44"
                    options={SORT_ORDER.map((value) => ({
                        value,
                        label: t(`sortOrder.${value}`),
                    }))}
                    onValueChange={(value) => {
                        router.replace(
                            routes.counselorsList({
                                ...filters,
                                sortOrder: value,
                                page: 1,
                            }),
                            { scroll: false },
                        );
                    }}
                />

                <Button
                    type="button"
                    variant="ghost"
                    className="h-12 min-w-28 shrink-0 px-8"
                    nativeButton={false}
                    render={<Link href={routes.counselors} />}
                >
                    {t('clear')}
                </Button>
            </div>

            <div className="border-sidebar-border space-y-3 border-t pt-5">
                <FilterChipRow label={t('languages')}>
                    <FilterChip
                        href={routes.counselorsList({ ...filters, languageId: undefined, page: 1 })}
                        active={filters.languageId == null}
                        label={t('allLanguages')}
                    />
                    {languagesData.languages.map((language) => (
                        <FilterChip
                            key={language.id}
                            href={routes.counselorsList({
                                ...filters,
                                languageId: language.id,
                                page: 1,
                            })}
                            active={filters.languageId === language.id}
                            label={language.name}
                        />
                    ))}
                </FilterChipRow>

                <FilterChipRow label={t('specialties')}>
                    <FilterChip
                        href={routes.counselorsList({
                            ...filters,
                            specialtyId: undefined,
                            page: 1,
                        })}
                        active={filters.specialtyId == null}
                        label={t('allSpecialties')}
                    />
                    {specialtiesData.specialties.map((specialty) => (
                        <FilterChip
                            key={specialty.id}
                            href={routes.counselorsList({
                                ...filters,
                                specialtyId: specialty.id,
                                page: 1,
                            })}
                            active={filters.specialtyId === specialty.id}
                            label={specialty.name}
                        />
                    ))}
                </FilterChipRow>

                <FilterChipRow label={t('fee')}>
                    {FEE_BANDS.map((band) => (
                        <FilterChip
                            key={band.id}
                            href={routes.counselorsList({
                                ...filters,
                                minPrice: band.minPrice,
                                maxPrice: band.maxPrice,
                                page: 1,
                            })}
                            active={activeFeeBand === band.id}
                            label={t(`feeBands.${band.id}`)}
                        />
                    ))}
                </FilterChipRow>
            </div>
        </div>
    );
}

export { CounselorsFilters };
