'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@repo/ui/components/ui/button';
import { FilterChip, FilterChipRow } from '@/components/ui/FilterChip';
import { FilterSelect } from '@/components/ui/FilterSelect';
import { SearchInputDebounced } from '@/components/ui/SearchInput';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';
import {
    DEFAULT_SORT_BY,
    DEFAULT_SORT_ORDER,
    SORT_BY,
    SORT_ORDER,
    USER_TYPES,
    type ListUsersInput,
} from '@/validation/list-users';

const SORT_BY_LABELS = {
    name: 'Name',
    email: 'Email',
    updatedAt: 'Updated',
    createdAt: 'Created',
} as const satisfies Record<(typeof SORT_BY)[number], string>;

const SORT_ORDER_LABELS = {
    asc: 'Ascending',
    desc: 'Descending',
} as const satisfies Record<(typeof SORT_ORDER)[number], string>;

type UsersFiltersProps = {
    filters: ListUsersInput;
};

function UsersFilters({ filters }: UsersFiltersProps) {
    const router = useRouter();
    const trpc = useTRPC();
    const { data: rolesData } = useSuspenseQuery(trpc.roles.listAll.queryOptions());

    return (
        <div className="border-sidebar-border space-y-5 rounded-2xl border bg-white p-5 shadow-[0px_2px_8px_-2px_#1f29370a]">
            <div className="flex flex-col gap-3 sm:flex-row">
                <SearchInputDebounced
                    label="Search users"
                    defaultValue={filters.q ?? ''}
                    placeholder="Search by name or email…"
                />

                <FilterSelect
                    value={filters.sortBy ?? DEFAULT_SORT_BY}
                    label="Sort by"
                    options={SORT_BY.map((value) => ({
                        value,
                        label: SORT_BY_LABELS[value],
                    }))}
                    onValueChange={(value) => {
                        router.replace(
                            routes.usersList({
                                ...filters,
                                sortBy: value,
                                page: 1,
                            }),
                            { scroll: false },
                        );
                    }}
                />

                <FilterSelect
                    value={filters.sortOrder ?? DEFAULT_SORT_ORDER}
                    label="Sort order"
                    className="sm:w-44"
                    options={SORT_ORDER.map((value) => ({
                        value,
                        label: SORT_ORDER_LABELS[value],
                    }))}
                    onValueChange={(value) => {
                        router.replace(
                            routes.usersList({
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
                    render={<Link href={routes.users} />}
                >
                    Clear
                </Button>
            </div>

            <div className="border-sidebar-border space-y-3 border-t pt-5">
                <FilterChipRow label="Type">
                    <FilterChip
                        href={routes.usersList({ ...filters, userType: undefined, page: 1 })}
                        active={filters.userType == null}
                        label="All types"
                    />
                    {USER_TYPES.map((type) => (
                        <FilterChip
                            key={type}
                            href={routes.usersList({ ...filters, userType: type, page: 1 })}
                            active={filters.userType === type}
                            label={type}
                        />
                    ))}
                </FilterChipRow>

                <FilterChipRow label="Role">
                    <FilterChip
                        href={routes.usersList({ ...filters, roleId: undefined, page: 1 })}
                        active={filters.roleId == null}
                        label="All roles"
                    />
                    {rolesData.roles.map((role) => (
                        <FilterChip
                            key={role.id}
                            href={routes.usersList({ ...filters, roleId: role.id, page: 1 })}
                            active={filters.roleId === role.id}
                            label={role.name}
                        />
                    ))}
                </FilterChipRow>
            </div>
        </div>
    );
}

export { UsersFilters };
