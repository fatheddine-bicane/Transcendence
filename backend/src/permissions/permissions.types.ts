export type PermissionDto = {
    id: number;
    key: string;
    description: string | null;
};

export type PermissionGroupDto = {
    id: string;
    label: string;
    permissions: PermissionDto[];
};
