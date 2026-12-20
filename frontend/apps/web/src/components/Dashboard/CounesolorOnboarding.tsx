'use client';

import { useMemo } from 'react';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { AlertCircle } from 'lucide-react';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { Card, CardContent } from '@repo/ui/components/ui/card';
import { toast } from '@repo/ui/components/ui/toast';
import type { CounselorApprovalDocumentType } from '@/lib/api/counselors/types';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import { APPROVAL_DOCUMENT_TYPES } from '@/validation/counselor-onboarding';
import {
    createOnboardingDefaultValues,
    createOnboardingFormSchema,
    onboardingFormOpts,
    toApplicationChanges,
    type EditableReviewStatus,
} from './Onboarding/constants';
import { OnboardingAffirmationSection } from './Onboarding/OnboardingAffirmationSection';
import {
    OnboardingDocumentsSection,
    type UploadedDocSummary,
} from './Onboarding/OnboardingDocumentsSection';
import { OnboardingHeader } from './Onboarding/OnboardingHeader';
import { OnboardingIdentitySection } from './Onboarding/OnboardingIdentitySection';
import { OnboardingIntegrityCard } from './Onboarding/OnboardingIntegrityCard';
import { OnboardingLanguagesSection } from './Onboarding/OnboardingLanguagesSection';
import { OnboardingRateSection } from './Onboarding/OnboardingRateSection';
import { OnboardingSpecialtiesSection } from './Onboarding/OnboardingSpecialtiesSection';

function CounesolorOnboarding() {
    const t = useTranslations('counselorOnboardingPage');
    const v = useTranslations('validation');
    const trpc = useTRPC();
    const queryClient = useQueryClient();

    const { data: review } = useSuspenseQuery(trpc.counselors.myReview.queryOptions());
    const { data: specialtiesData } = useSuspenseQuery(trpc.catalog.specialties.queryOptions());
    const { data: languagesData } = useSuspenseQuery(trpc.catalog.languages.queryOptions());
    const { data: documentsData } = useSuspenseQuery(trpc.documents.approval.queryOptions());

    const submitMutation = useMutation(trpc.counselors.submitReview.mutationOptions());
    const resubmitMutation = useMutation(trpc.counselors.resubmitReview.mutationOptions());

    const status: EditableReviewStatus =
        review.review_status === 'APPROVED' ? 'DRAFT' : review.review_status;
    const isEditable = status === 'DRAFT' || status === 'RESUBMIT';

    const latestDocumentByType = useMemo(() => {
        const map = new Map<CounselorApprovalDocumentType, UploadedDocSummary>();
        for (const doc of documentsData.documents) {
            if ((APPROVAL_DOCUMENT_TYPES as readonly string[]).includes(doc.documentType)) {
                const docType = doc.documentType as CounselorApprovalDocumentType;
                map.set(docType, {
                    id: doc.documentId,
                    name: doc.name?.trim() || `${docType}.pdf`,
                });
            }
        }
        return map;
    }, [documentsData.documents]);

    const uploadedDocCount = useMemo(() => {
        const missingCount = APPROVAL_DOCUMENT_TYPES.filter(
            (docType) =>
                !latestDocumentByType.has(docType) && review.missingDocuments.includes(docType),
        ).length;
        return APPROVAL_DOCUMENT_TYPES.length - missingCount;
    }, [latestDocumentByType, review.missingDocuments]);

    const formSchema = useMemo(() => createOnboardingFormSchema(status, v), [status, v]);

    const form = useAppForm({
        ...onboardingFormOpts,
        defaultValues: createOnboardingDefaultValues(review),
        validators: {
            onSubmit: formSchema,
            onSubmitAsync: async ({ value }) => {
                if (uploadedDocCount < APPROVAL_DOCUMENT_TYPES.length) {
                    return {
                        form: t('errors.missingDocuments'),
                    };
                }

                const changes = toApplicationChanges(value);

                try {
                    const result =
                        status === 'RESUBMIT'
                            ? await resubmitMutation.mutateAsync(changes)
                            : await submitMutation.mutateAsync({
                                  ...changes,
                                  credentialsConfirmed: true,
                                  privacyPolicyAccepted: true,
                              });
                    toast.success(result.message);
                    return null;
                } catch (error) {
                    return {
                        form: getClientErrorMessage(error, t('errors.submitFailed')),
                    };
                }
            },
        },
        onSubmit: async () => {
            await queryClient.invalidateQueries(trpc.counselors.myReview.queryFilter());
        },
    });

    return (
        <AppForm
            form={form}
            className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-8 px-1 pb-12 sm:px-4"
        >
            <OnboardingHeader form={form} status={status} uploadedDocCount={uploadedDocCount} />

            <div className="grid gap-8 lg:grid-cols-12">
                <div className="flex min-w-0 flex-col gap-8 lg:col-span-8">
                    {review.review_feedback.length > 0 && (
                        <Card className="border-warning/30 bg-warning-lighter shadow-xs">
                            <CardContent className="flex gap-3">
                                <AlertCircle
                                    className="text-warning mt-0.5 size-5 shrink-0"
                                    aria-hidden
                                />
                                <div className="flex flex-col gap-2">
                                    <h2 className="font-jakarta text-warning-deep text-base font-semibold">
                                        {t('feedbackTitle')}
                                    </h2>
                                    <ul className="text-warning list-disc space-y-1 ps-5 text-sm leading-6">
                                        {review.review_feedback.map((entry, idx) => (
                                            <li key={idx}>{entry}</li>
                                        ))}
                                    </ul>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    <OnboardingIdentitySection form={form} isEditable={isEditable} />

                    <OnboardingSpecialtiesSection
                        form={form}
                        specialties={specialtiesData.specialties}
                        isEditable={isEditable}
                    />

                    <OnboardingLanguagesSection
                        form={form}
                        languages={languagesData.languages}
                        isEditable={isEditable}
                    />

                    <OnboardingRateSection form={form} isEditable={isEditable} />

                    <OnboardingDocumentsSection
                        latestDocumentByType={latestDocumentByType}
                        isEditable={isEditable}
                    />

                    <OnboardingAffirmationSection
                        form={form}
                        status={status}
                        isEditable={isEditable}
                    />
                </div>

                <OnboardingIntegrityCard form={form} uploadedDocCount={uploadedDocCount} />
            </div>
        </AppForm>
    );
}

export { CounesolorOnboarding };
