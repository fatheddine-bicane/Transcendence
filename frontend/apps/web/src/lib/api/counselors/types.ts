export type CounselorGender = 'FEMALE' | 'MALE' | 'OTHER';

export type CounselorDto = {
    counselorId: number;
    firstName: string;
    lastName: string;
    bio: string | null;
    gender: CounselorGender | null;
    expYears: number | null;
    price: number | null;
    specialties: string[];
    languages: string[];
    openSlotCount: number;
};

export type CounselorDetailsDto = CounselorDto & {
    title: string | null;
    avatarUrl: string | null;
    aboutParagraphs: string[];
};

export type ListCounselorsResult = {
    counselors: CounselorDto[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
};

export type GetCounselorResult = {
    counselor: CounselorDto & {
        title: string | null;
    };
};
