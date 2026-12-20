'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Eye, Pencil } from 'lucide-react';
import { Button } from '@repo/ui/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@repo/ui/components/ui/table';
import { DeleteUserButton } from '@/components/Users/DeleteUserButton';
import { ResendInviteButton } from '@/components/Users/ResendInviteButton';
import { UsersFilters } from '@/components/Users/UsersFilters';
import { Pagination } from '@/components/Pagination';
import { formatDate } from '@/lib/format-date';
import { hasPermission, Permission } from '@/lib/permissions';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';
import type { ListUsersInput } from '@/validation/list-users';

type Props = {
    filters: ListUsersInput;
};

function UsersList({ filters }: Props) {
    const trpc = useTRPC();

    const { data: me } = useSuspenseQuery(trpc.auth.me.queryOptions());
    const { data: usersData } = useSuspenseQuery(trpc.users.list.queryOptions(filters));

    const canUpdate = hasPermission(me.permissions, Permission.USERS_UPDATE);
    const canInvite = hasPermission(me.permissions, Permission.USERS_INVITE);
    const canDelete = hasPermission(me.permissions, Permission.USERS_DELETE);

    return (
        <div className="space-y-4">
            <UsersFilters filters={filters} />

            <div className="border-sidebar-border overflow-hidden rounded-2xl border bg-white shadow-[0px_2px_8px_-2px_#1f29370a]">
                <Table>
                    <TableHeader>
                        <TableRow className="hover:bg-transparent">
                            <TableHead>Name</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Role</TableHead>
                            <TableHead>Updated</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {usersData.users.length === 0 && (
                            <TableRow>
                                <TableCell
                                    colSpan={6}
                                    className="text-muted-foreground h-24 text-center"
                                >
                                    No users found.
                                </TableCell>
                            </TableRow>
                        )}

                        {usersData.users.map((user) => {
                            const isSelf = user.id === me.id;
                            const showEdit = canUpdate;
                            const showResend =
                                canInvite &&
                                user.mustChangePassword &&
                                user.userType === 'internal';
                            const showDelete = canDelete && !isSelf;

                            return (
                                <TableRow key={user.id}>
                                    <TableCell className="font-medium">
                                        {user.firstName} {user.lastName}
                                        {user.mustChangePassword && (
                                            <span className="bg-muted text-muted-foreground ml-2 rounded-md px-1.5 py-0.5 text-xs font-medium">
                                                Must change password
                                            </span>
                                        )}
                                    </TableCell>
                                    <TableCell>{user.email}</TableCell>
                                    <TableCell className="capitalize">{user.userType}</TableCell>
                                    <TableCell className="capitalize">{user.role ?? '—'}</TableCell>
                                    <TableCell>{formatDate(user.updatedAt)}</TableCell>
                                    <TableCell>
                                        <div className="flex items-center justify-end gap-2">
                                            <Button
                                                size="sm"
                                                className="bg-neutral hover:bg-neutral-light h-9 gap-2 text-white"
                                                nativeButton={false}
                                                render={<Link href={routes.user(user.id)} />}
                                            >
                                                {showEdit ? (
                                                    <Pencil className="size-3.5" aria-hidden />
                                                ) : (
                                                    <Eye className="size-3.5" aria-hidden />
                                                )}
                                                {showEdit ? 'Edit' : 'View'}
                                            </Button>
                                            {showResend && (
                                                <ResendInviteButton
                                                    user={{ id: user.id, email: user.email }}
                                                />
                                            )}
                                            {showDelete && (
                                                <DeleteUserButton
                                                    user={{
                                                        id: user.id,
                                                        name: `${user.firstName} ${user.lastName}`,
                                                    }}
                                                />
                                            )}
                                        </div>
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </div>

            <Pagination
                page={usersData.page}
                totalPages={usersData.totalPages}
                total={usersData.total}
                itemLabel="users"
                hrefForPage={(page) =>
                    routes.usersList({
                        page,
                        q: filters.q,
                        userType: filters.userType,
                        roleId: filters.roleId,
                        sortBy: filters.sortBy,
                        sortOrder: filters.sortOrder,
                    })
                }
            />
        </div>
    );
}

export { UsersList };
