import type { gender } from '../generated/prisma/client.js';

export type CounselorDto = {
    counselorId: number;
    firstName: string;
    lastName: string;
    profilePictureId: number | null;
    bio: string | null;
    gender: gender | null;
    expYears: number | null;
    price: number | null;
    specialties: string[];
    languages: string[];
    openSlotCount: number;
};

export type CounselorDetailsDto = CounselorDto & {
    title: string | null;
    city: string | null;
};

export type ListCounselorsResult = {
    counselors: CounselorDto[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
};

export type GetCounselorResult = {
    counselor: CounselorDetailsDto;
};
