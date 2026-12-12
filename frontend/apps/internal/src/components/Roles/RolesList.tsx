'use client';

import { useSuspenseQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Eye, Pencil, Shield } from 'lucide-react';
import { Button } from '@repo/ui/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@repo/ui/components/ui/card';
import { DeleteRoleButton } from '@/components/Roles/DeleteRoleButton';
import { Pagination } from '@/components/Pagination';
import { formatDate } from '@/lib/format-date';
import { hasPermission, Permission } from '@/lib/permissions';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';
import type { RoleListItem } from '@/validation/role';

type Props = {
    page: number;
};

function RolesList({ page }: Props) {
    const trpc = useTRPC();

    const { data: me } = useSuspenseQuery(trpc.auth.me.queryOptions());
    const { data: rolesData } = useSuspenseQuery(trpc.roles.list.queryOptions({ page }));

    const canUpdate = hasPermission(me.permissions, Permission.ROLES_UPDATE);
    const canDelete = hasPermission(me.permissions, Permission.ROLES_DELETE);

    return (
        <div className="space-y-4">
            <ul className="grid gap-3">
                {rolesData.roles.map((role) => (
                    <li key={role.id}>
                        <RoleCard role={role} canUpdate={canUpdate} canDelete={canDelete} />
                    </li>
                ))}
            </ul>

            <Pagination
                page={rolesData.page}
                totalPages={rolesData.totalPages}
                total={rolesData.total}
                itemLabel="roles"
                hrefForPage={routes.rolesPage}
            />
        </div>
    );
}

type RoleCardProps = {
    role: RoleListItem;
    canUpdate: boolean;
    canDelete: boolean;
};

function RoleCard({ role, canUpdate, canDelete }: RoleCardProps) {
    const showEdit = canUpdate && !role.isSystem;
    const showDelete = canDelete && !role.isSystem && role.userCount === 0;

    return (
        <Card size="sm" className="shadow-sm">
            <CardHeader className="border-border border-b">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <CardTitle className="flex items-center gap-2">
                            <Shield className="text-muted-foreground size-4" />
                            {role.name}
                            {role.isSystem && (
                                <span className="bg-muted text-muted-foreground rounded-md px-1.5 py-0.5 text-xs font-medium">
                                    System
                                </span>
                            )}
                        </CardTitle>
                        <CardDescription className="mt-1">
                            {role.description || 'No description'}
                        </CardDescription>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                        <Button
                            className="bg-neutral hover:bg-neutral-light h-10 gap-2 px-4 py-2 text-white"
                            nativeButton={false}
                            render={<Link href={routes.role(role.id)} />}
                        >
                            {showEdit ? (
                                <Pencil className="size-4" aria-hidden />
                            ) : (
                                <Eye className="size-4" aria-hidden />
                            )}
                            {showEdit ? 'Edit' : 'View'}
                        </Button>

                        {showDelete && <DeleteRoleButton role={{ id: role.id, name: role.name }} />}
                    </div>
                </div>
            </CardHeader>
            <CardContent className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 pt-3 text-xs">
                <span>{role.permissions.length} permissions</span>
                <span>
                    {role.userCount} {role.userCount === 1 ? 'user' : 'users'}
                </span>
                <span>Updated {formatDate(role.updatedAt)}</span>
            </CardContent>
        </Card>
    );
}

export { RolesList };
