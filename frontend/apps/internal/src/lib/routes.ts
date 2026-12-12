import { LayoutDashboard, Shield, Users } from 'lucide-react';

const routes = {
    signIn: '/',
    changePassword: '/change-password',
    dashboard: '/dashboard',
    users: '/dashboard/users',
    usersInvite: '/dashboard/users/invite',
    usersPage: (page: number) =>
        page <= 1 ? '/dashboard/users' : `/dashboard/users?page=${page}`,
    user: (id: number | string) => `/dashboard/users/${id}`,
    roles: '/dashboard/roles',
    rolesNew: '/dashboard/roles/new',
    rolesPage: (page: number) =>
        page <= 1 ? '/dashboard/roles' : `/dashboard/roles?page=${page}`,
    role: (id: number | string) => `/dashboard/roles/${id}`,
} as const;

const dashboardNavItems = [
    { href: routes.dashboard, label: 'Dashboard', icon: LayoutDashboard, exact: true },
    { href: routes.users, label: 'Users', icon: Users, exact: false },
    { href: routes.roles, label: 'Roles', icon: Shield, exact: false },
] as const;

export { dashboardNavItems, routes };
