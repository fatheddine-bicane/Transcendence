'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Button } from '@repo/ui/components/ui/button';
import { Input } from '@repo/ui/components/ui/input';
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

const selectClassName =
    'border-input bg-accent text-input focus-visible:ring-primary-light/30 h-12 w-full rounded-xl border px-4 text-base outline-none focus-visible:ring-3';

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
    const trpc = useTRPC();
    const { data: rolesData } = useSuspenseQuery(trpc.roles.listAll.queryOptions());

    return (
        <form
            method="get"
            action={routes.users}
            className="bg-background grid gap-3 rounded-2xl border p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6"
        >
            <label className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-2">
                <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                    Search
                </span>
                <Input
                    name="q"
                    type="search"
                    defaultValue={filters.q ?? ''}
                    placeholder="Name or email"
                    className="h-12 py-0"
                />
            </label>

            <label className="flex flex-col gap-1.5">
                <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                    Type
                </span>
                <select
                    name="userType"
                    defaultValue={filters.userType ?? ''}
                    className={selectClassName}
                >
                    <option value="">All types</option>
                    {USER_TYPES.map((type) => (
                        <option key={type} value={type}>
                            {type}
                        </option>
                    ))}
                </select>
            </label>

            <label className="flex flex-col gap-1.5">
                <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                    Role
                </span>
                <select
                    name="roleId"
                    defaultValue={filters.roleId ?? ''}
                    className={selectClassName}
                >
                    <option value="">All roles</option>
                    {rolesData.roles.map((role) => (
                        <option key={role.id} value={role.id}>
                            {role.name}
                        </option>
                    ))}
                </select>
            </label>

            <label className="flex flex-col gap-1.5">
                <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                    Sort by
                </span>
                <select
                    name="sortBy"
                    defaultValue={filters.sortBy ?? DEFAULT_SORT_BY}
                    className={selectClassName}
                >
                    {SORT_BY.map((value) => (
                        <option key={value} value={value}>
                            {SORT_BY_LABELS[value]}
                        </option>
                    ))}
                </select>
            </label>

            <label className="flex flex-col gap-1.5">
                <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                    Order
                </span>
                <select
                    name="sortOrder"
                    defaultValue={filters.sortOrder ?? DEFAULT_SORT_ORDER}
                    className={selectClassName}
                >
                    {SORT_ORDER.map((value) => (
                        <option key={value} value={value}>
                            {SORT_ORDER_LABELS[value]}
                        </option>
                    ))}
                </select>
            </label>

            <div className="flex flex-wrap items-end gap-2 sm:col-span-2 lg:col-span-6">
                <Button type="submit" className="h-12">
                    Apply filters
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    className="h-12"
                    nativeButton={false}
                    render={<Link href={routes.users} />}
                >
                    Clear
                </Button>
            </div>
        </form>
    );
}

export { UsersFilters };
