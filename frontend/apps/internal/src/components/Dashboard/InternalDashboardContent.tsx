'use client';

import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
    ChevronRight,
    ClipboardCheck,
    Shield,
    ShieldCheck,
    Stethoscope,
    Users,
} from 'lucide-react';
import { Button } from '@repo/ui/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@repo/ui/components/ui/card';
import { InviteUserDialog } from '@/components/Users/InviteUserDialog';
import type { PendingCounselorDto } from '@/lib/api/counselors';
import { formatDate } from '@/lib/format-date';
import { hasPermission, Permission } from '@/lib/permissions';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';
import type { UserListItem } from '@/validation/user';

const PREVIEW_LIMIT = 5;

type QuickActionItem = {
    href: string;
    label: string;
};

function InternalDashboardContent() {
    const trpc = useTRPC();
    const { data: me } = useSuspenseQuery(trpc.auth.me.queryOptions());

    const canReviewCounselors = hasPermission(me.permissions, Permission.COUNSELORS_REVIEW);
    const canReadUsers = hasPermission(me.permissions, Permission.USERS_READ);
    const canInviteUsers = hasPermission(me.permissions, Permission.USERS_INVITE);
    const canReadRoles = hasPermission(me.permissions, Permission.ROLES_READ);
    const canCreateRoles = hasPermission(me.permissions, Permission.ROLES_CREATE);

    const { data: pendingCounselors = [] } = useQuery(
        trpc.counselors.pending.queryOptions(
            { status: 'PENDING' },
            { enabled: canReviewCounselors },
        ),
    );
    const { data: resubmitCounselors = [] } = useQuery(
        trpc.counselors.pending.queryOptions(
            { status: 'RESUBMIT' },
            { enabled: canReviewCounselors },
        ),
    );
    const { data: usersData } = useQuery(
        trpc.users.list.queryOptions(
            { page: 1, sortBy: 'createdAt', sortOrder: 'desc' },
            { enabled: canReadUsers },
        ),
    );
    const { data: rolesData } = useQuery(
        trpc.roles.list.queryOptions({ page: 1 }, { enabled: canReadRoles }),
    );

    const quickActions: QuickActionItem[] = [
        canReviewCounselors && {
            href: routes.counselors,
            label: 'Review counselor applications',
        },
        canReadUsers && {
            href: routes.users,
            label: 'Manage users',
        },
        canReadRoles && {
            href: routes.roles,
            label: 'Manage roles & permissions',
        },
        canCreateRoles && {
            href: routes.rolesNew,
            label: 'Create custom role',
        },
    ].filter((item) => item !== false);

    return (
        <main className="space-y-6 pb-8">
            <DashboardWelcomeCard role={me.role} canInviteUsers={canInviteUsers} />

            <DashboardKpiGrid
                canReviewCounselors={canReviewCounselors}
                canReadUsers={canReadUsers}
                canReadRoles={canReadRoles}
                pendingCount={pendingCounselors.length}
                resubmitCount={resubmitCounselors.length}
                totalUsers={usersData?.total ?? 0}
                totalRoles={rolesData?.total ?? 0}
            />

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-8">
                    {canReviewCounselors && (
                        <PendingCounselorsCard
                            counselors={pendingCounselors.slice(0, PREVIEW_LIMIT)}
                        />
                    )}

                    {canReadUsers && (
                        <RecentUsersCard users={usersData?.users.slice(0, PREVIEW_LIMIT) ?? []} />
                    )}

                    {!canReviewCounselors && !canReadUsers && (
                        <Card>
                            <CardContent className="text-muted-foreground py-6 text-sm">
                                Your current role has {me.permissions.length} assigned{' '}
                                {me.permissions.length === 1 ? 'permission' : 'permissions'}.
                            </CardContent>
                        </Card>
                    )}
                </div>

                {quickActions.length > 0 && <QuickActionsCard actions={quickActions} />}
            </div>
        </main>
    );
}

function DashboardWelcomeCard({
    role,
    canInviteUsers,
}: {
    role: string | null;
    canInviteUsers: boolean;
}) {
    return (
        <Card>
            <CardHeader className="gap-3">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-2">
                        <span className="bg-primary-lighter text-primary inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide capitalize">
                            <ShieldCheck className="size-3.5" aria-hidden />
                            {role ?? 'Staff'}
                        </span>
                        <CardTitle className="text-3xl tracking-tight">Internal Portal</CardTitle>
                        <CardDescription className="text-foreground max-w-2xl text-base">
                            Monitor counselor applications, user accounts, and access roles across
                            NafsCare.
                        </CardDescription>
                    </div>

                    {canInviteUsers && <InviteUserDialog />}
                </div>
            </CardHeader>
        </Card>
    );
}

type DashboardKpiGridProps = {
    canReviewCounselors: boolean;
    canReadUsers: boolean;
    canReadRoles: boolean;
    pendingCount: number;
    resubmitCount: number;
    totalUsers: number;
    totalRoles: number;
};

function DashboardKpiGrid({
    canReviewCounselors,
    canReadUsers,
    canReadRoles,
    pendingCount,
    resubmitCount,
    totalUsers,
    totalRoles,
}: DashboardKpiGridProps) {
    if (!canReviewCounselors && !canReadUsers && !canReadRoles) {
        return null;
    }

    return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {canReviewCounselors && (
                <Card size="sm" className="gap-1">
                    <CardContent className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-3">
                            <div className="bg-warning-lighter text-warning flex size-10 items-center justify-center rounded-xl">
                                <Stethoscope className="size-5" aria-hidden />
                            </div>
                            {resubmitCount > 0 && (
                                <Link
                                    href={`${routes.counselors}?status=RESUBMIT`}
                                    className="bg-warning-lighter text-warning rounded-full px-2.5 py-0.5 text-xs font-medium hover:underline"
                                >
                                    {resubmitCount} resubmit
                                </Link>
                            )}
                        </div>
                        <p className="text-foreground pt-2 text-sm">Pending counselor reviews</p>
                        <p className="font-jakarta text-neutral-light text-3xl font-semibold tracking-tight">
                            {pendingCount}
                        </p>
                    </CardContent>
                </Card>
            )}

            {canReadUsers && (
                <Card size="sm" className="gap-1">
                    <CardContent className="flex flex-col gap-1">
                        <div className="bg-primary-lighter text-primary flex size-10 items-center justify-center rounded-xl">
                            <Users className="size-5" aria-hidden />
                        </div>
                        <p className="text-foreground pt-2 text-sm">Total users</p>
                        <p className="font-jakarta text-neutral-light text-3xl font-semibold tracking-tight">
                            {totalUsers}
                        </p>
                    </CardContent>
                </Card>
            )}

            {canReadRoles && (
                <Card size="sm" className="gap-1">
                    <CardContent className="flex flex-col gap-1">
                        <div className="bg-secondary-lighter text-secondary flex size-10 items-center justify-center rounded-xl">
                            <Shield className="size-5" aria-hidden />
                        </div>
                        <p className="text-foreground pt-2 text-sm">Configured roles</p>
                        <p className="font-jakarta text-neutral-light text-3xl font-semibold tracking-tight">
                            {totalRoles}
                        </p>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}

function PendingCounselorsCard({ counselors }: { counselors: PendingCounselorDto[] }) {
    return (
        <Card>
            <CardHeader className="flex-row items-center justify-between gap-3">
                <div>
                    <CardTitle className="text-xl">Pending Counselor Applications</CardTitle>
                    <CardDescription>
                        Oldest pending submissions awaiting a review decision.
                    </CardDescription>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    nativeButton={false}
                    render={<Link href={routes.counselors} />}
                >
                    View all
                </Button>
            </CardHeader>
            <CardContent>
                {counselors.length === 0 ? (
                    <p className="text-muted-foreground text-sm">
                        No pending counselor applications right now.
                    </p>
                ) : (
                    <ul className="divide-sidebar-border divide-y">
                        {counselors.map((counselor) => {
                            const fullName =
                                `${counselor.users.first_name} ${counselor.users.last_name}`.trim();
                            return (
                                <li
                                    key={counselor.id}
                                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                >
                                    <div className="min-w-0">
                                        <p className="text-neutral-light text-sm font-medium">
                                            {fullName}
                                        </p>
                                        <p className="text-muted-foreground truncate text-xs">
                                            {counselor.users.email} · Applied{' '}
                                            {formatDate(counselor.users.created_at)}
                                        </p>
                                    </div>
                                    <Button
                                        size="lg"
                                        className="bg-neutral hover:bg-neutral-light shrink-0 gap-1.5 text-white"
                                        nativeButton={false}
                                        render={<Link href={routes.counselor(counselor.id)} />}
                                    >
                                        <ClipboardCheck className="size-3.5" aria-hidden />
                                        Review
                                    </Button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </CardContent>
        </Card>
    );
}

function RecentUsersCard({ users }: { users: UserListItem[] }) {
    return (
        <Card>
            <CardHeader className="flex-row items-center justify-between gap-3">
                <div>
                    <CardTitle className="text-xl">Recent Users</CardTitle>
                    <CardDescription>Most recently registered or invited accounts.</CardDescription>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    nativeButton={false}
                    render={<Link href={routes.users} />}
                >
                    View all
                </Button>
            </CardHeader>
            <CardContent>
                {users.length === 0 ? (
                    <p className="text-muted-foreground text-sm">No users found.</p>
                ) : (
                    <ul className="divide-sidebar-border divide-y">
                        {users.map((user) => (
                            <li
                                key={user.id}
                                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                            >
                                <div className="min-w-0">
                                    <p className="text-neutral-light text-sm font-medium">
                                        {user.firstName} {user.lastName}
                                    </p>
                                    <p className="text-muted-foreground truncate text-xs">
                                        {user.email} ·{' '}
                                        <span className="capitalize">{user.userType}</span>
                                        {user.role ? ` (${user.role})` : ''}
                                    </p>
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    nativeButton={false}
                                    render={<Link href={routes.user(user.id)} />}
                                >
                                    View
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
            </CardContent>
        </Card>
    );
}

function QuickActionsCard({ actions }: { actions: QuickActionItem[] }) {
    return (
        <aside className="lg:col-span-4">
            <Card size="sm" className="gap-0 overflow-hidden py-0">
                <div className="border-sidebar-border border-b px-5 py-4">
                    <CardTitle className="text-lg">Quick Actions</CardTitle>
                </div>
                <div className="divide-sidebar-border divide-y">
                    {actions.map((action) => (
                        <Link
                            key={action.href}
                            href={action.href}
                            className="hover:bg-muted/60 flex items-center justify-between gap-3 px-5 py-4 transition-colors"
                        >
                            <span className="text-neutral-light text-sm font-medium">
                                {action.label}
                            </span>
                            <ChevronRight className="text-muted-foreground size-4" aria-hidden />
                        </Link>
                    ))}
                </div>
            </Card>
        </aside>
    );
}

export { InternalDashboardContent };
