export type UserRole = {
    role: string | null;
    roleId: number | null;
    permissions: string[];
};

export type RoleDto = {
    id: number;
    name: string;
    description: string | null;
    isSystem: boolean;
    permissions: string[];
    userCount: number;
    createdAt: Date;
    updatedAt: Date;
};

export type ListRolesResult = {
    roles: RoleDto[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
};
