import { z } from 'zod';

export const REVIEW_DECISION_STATUSES = ['APPROVED', 'RESUBMIT', 'REJECTED'] as const;

export type ReviewDecisionStatus = (typeof REVIEW_DECISION_STATUSES)[number];

export const COUNSELOR_REVIEW_TAB_STATUSES = ['PENDING', 'RESUBMIT', 'REJECTED'] as const;

export type CounselorReviewTabStatus = (typeof COUNSELOR_REVIEW_TAB_STATUSES)[number];

export const counselorReviewListQuerySchema = z.object({
    status: z.enum(COUNSELOR_REVIEW_TAB_STATUSES).catch('PENDING'),
});

export const counselorReviewListInputSchema = z.object({
    status: z.enum(COUNSELOR_REVIEW_TAB_STATUSES).default('PENDING'),
});

export const reviewCounselorFormSchema = z.object({
    status: z.enum(REVIEW_DECISION_STATUSES),
    feedback: z.string().trim().min(1, 'Feedback is required.'),
});

export const reviewCounselorInputSchema = reviewCounselorFormSchema.extend({
    counselorId: z.number().int().positive(),
});

export type ReviewCounselorFormValues = z.infer<typeof reviewCounselorFormSchema>;
export type ReviewCounselorInput = z.infer<typeof reviewCounselorInputSchema>;
