const routes = {
    dashboard: '/dashboard',
    roles: '/dashboard/roles',
    rolesNew: '/dashboard/roles/new',
    role: (id: number | string) => `/dashboard/roles/${id}`,
} as const;

export { routes };
