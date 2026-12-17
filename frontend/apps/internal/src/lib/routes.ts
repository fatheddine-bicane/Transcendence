import { LayoutDashboard, Shield, Users } from 'lucide-react';
import {
    DEFAULT_SORT_BY,
    DEFAULT_SORT_ORDER,
    type ListUsersInput,
} from '@/validation/list-users';

type UsersListParams = Partial<
    Pick<ListUsersInput, 'page' | 'q' | 'userType' | 'roleId' | 'sortBy' | 'sortOrder'>
>;

function usersList(params: UsersListParams = {}) {
    const search = new URLSearchParams();

    if (params.page != null && params.page > 1) {
        search.set('page', String(params.page));
    }
    if (params.q) {
        search.set('q', params.q);
    }
    if (params.userType) {
        search.set('userType', params.userType);
    }
    if (params.roleId != null) {
        search.set('roleId', String(params.roleId));
    }
    if (params.sortBy && params.sortBy !== DEFAULT_SORT_BY) {
        search.set('sortBy', params.sortBy);
    }
    if (params.sortOrder && params.sortOrder !== DEFAULT_SORT_ORDER) {
        search.set('sortOrder', params.sortOrder);
    }

    const query = search.toString();
    return query ? `/dashboard/users?${query}` : '/dashboard/users';
}

const routes = {
    signIn: '/',
    changePassword: '/change-password',
    dashboard: '/dashboard',
    users: '/dashboard/users',
    usersInvite: '/dashboard/users/invite',
    usersList,
    usersPage: (page: number) => usersList({ page }),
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
export type { UsersListParams };
