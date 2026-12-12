import { LayoutDashboard, Shield } from 'lucide-react';

const routes = {
    signIn: '/',
    changePassword: '/change-password',
    dashboard: '/dashboard',
    roles: '/dashboard/roles',
    rolesNew: '/dashboard/roles/new',
    rolesPage: (page: number) =>
        page <= 1 ? '/dashboard/roles' : `/dashboard/roles?page=${page}`,
    role: (id: number | string) => `/dashboard/roles/${id}`,
} as const;

const dashboardNavItems = [
    { href: routes.dashboard, label: 'Dashboard', icon: LayoutDashboard, exact: true },
    { href: routes.roles, label: 'Roles', icon: Shield, exact: false },
] as const;

export { dashboardNavItems, routes };
