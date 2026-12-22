import type { counselors_review_status } from '../generated/prisma/enums.js';

export type InviteEmailParams = {
    to: string;
    firstName: string;
    temporaryPassword: string;
};

export type CounselorReviewEmailParams = {
    to: string;
    firstName: string;
    status: counselors_review_status;
    feedback: string;
};

export type AppointmentStartedEmailParams = {
    to: string;
    recipientName: string;
    otherPartyName: string;
    startTime: Date;
    endTime: Date;
    appointmentId: number;
};
