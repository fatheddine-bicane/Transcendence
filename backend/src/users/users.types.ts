import type { UserType } from './enums/user-type.enum.js';

export type UserDto = {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    userType: UserType;
    role: string | null;
    roleId: number | null;
    mustChangePassword: boolean;
    createdAt: Date;
    updatedAt: Date;
};

export type ListUsersResult = {
    users: UserDto[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
};
