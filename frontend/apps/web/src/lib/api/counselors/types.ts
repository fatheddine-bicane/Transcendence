export type CounselorGender = 'FEMALE' | 'MALE' | 'OTHER';

export type CounselorDto = {
    counselorId: number;
    firstName: string;
    lastName: string;
    profilePictureId?: number | null;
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
    city: string | null;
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
        city: string | null;
    };
};

export type CounselorReviewStatus =
    | 'DRAFT'
    | 'PENDING'
    | 'APPROVED'
    | 'REJECTED'
    | 'RESUBMIT';

export type CounselorApprovalDocumentType =
    | 'PROFESSIONAL_LICENCE'
    | 'ID_CARD'
    | 'BACKGROUND_CHECK';

export type CounselorReviewProfileDto = {
    professionalTitle: string | null;
    licenseNumber: string | null;
    city: string | null;
    specialtyIds: number[];
    otherSpecialties: string | null;
    languageIds: number[];
    price: number | null;
    expYears: number | null;
};

export type CounselorReviewResult = {
    review_status: CounselorReviewStatus;
    review_feedback: string[];
    profile: CounselorReviewProfileDto;
    profileComplete: boolean;
    documentsComplete: boolean;
    missingProfileFields: string[];
    missingDocuments: CounselorApprovalDocumentType[];
    canSubmit: boolean;
    canResubmit: boolean;
};

export type CounselorReviewMutationResult = {
    message: string;
    status: CounselorReviewStatus;
};
