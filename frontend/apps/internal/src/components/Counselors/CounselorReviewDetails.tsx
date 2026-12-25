'use client';

import { useState } from 'react';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
    CheckCircle2,
    Download,
    Eye,
    FileText,
    Loader2,
    MessageSquareWarning,
    RefreshCw,
    XCircle,
} from 'lucide-react';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { Button } from '@repo/ui/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@repo/ui/components/ui/card';
import { Field, FieldError, FieldLabel } from '@repo/ui/components/ui/field';
import {
    FilePreviewDialog,
    type FilePreviewTarget,
} from '@repo/ui/components/ui/file-preview-dialog';
import { toast } from '@repo/ui/components/ui/toast';
import { cn } from '@repo/ui/lib/utils';
import type { CounselorApprovalDocumentType, CounselorReviewStatus } from '@/lib/api/counselors';
import { formatDate } from '@/lib/format-date';
import { hasPermission, Permission } from '@/lib/permissions';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import {
    reviewCounselorFormSchema,
    type ReviewDecisionStatus,
} from '@/validation/counselor-review';

const STATUS_BADGE_STYLES: Record<CounselorReviewStatus, string> = {
    DRAFT: 'bg-muted text-muted-foreground',
    PENDING: 'bg-warning-lighter text-warning',
    APPROVED: 'bg-primary-lighter text-primary',
    RESUBMIT: 'bg-warning-lighter text-warning',
    REJECTED: 'bg-destructive/10 text-destructive',
};

const DECISION_OPTIONS: ReadonlyArray<{
    value: ReviewDecisionStatus;
    label: string;
    icon: typeof CheckCircle2;
    activeClassName: string;
}> = [
    {
        value: 'APPROVED',
        label: 'Approve',
        icon: CheckCircle2,
        activeClassName: 'border-primary bg-primary-lighter text-primary hover:bg-primary-lighter',
    },
    {
        value: 'RESUBMIT',
        label: 'Request Changes',
        icon: RefreshCw,
        activeClassName: 'border-warning bg-warning-lighter text-warning hover:bg-warning-lighter',
    },
    {
        value: 'REJECTED',
        label: 'Reject',
        icon: XCircle,
        activeClassName:
            'border-destructive bg-destructive/10 text-destructive hover:bg-destructive/10',
    },
];

const DOCUMENT_TYPE_LABELS: Record<CounselorApprovalDocumentType, string> = {
    PROFESSIONAL_LICENCE: 'Practice Authorization',
    ID_CARD: 'Identity Card (CIN)',
    BACKGROUND_CHECK: 'Background Check',
};

type Props = {
    counselorId: number;
};

function CounselorReviewDetails({ counselorId }: Props) {
    const router = useRouter();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const [downloadingId, setDownloadingId] = useState<number | null>(null);
    const [previewingId, setPreviewingId] = useState<number | null>(null);
    const [previewFile, setPreviewFile] = useState<FilePreviewTarget | null>(null);

    const { data: me } = useSuspenseQuery(trpc.auth.me.queryOptions());
    const { data: counselor } = useSuspenseQuery(
        trpc.counselors.get.queryOptions({ id: counselorId }),
    );

    const canReview = hasPermission(me.permissions, Permission.COUNSELORS_REVIEW);
    const isPending = counselor.review_status === 'PENDING';
    const reviewMutation = useMutation(trpc.counselors.review.mutationOptions());
    const downloadMutation = useMutation(trpc.documents.downloadUrl.mutationOptions());

    async function handleOpenDocument(documentId: number) {
        setDownloadingId(documentId);
        try {
            const { downloadUrl } = await downloadMutation.mutateAsync({ documentId });
            window.open(downloadUrl, '_blank', 'noopener,noreferrer');
        } catch (error) {
            toast.error(getClientErrorMessage(error, 'Could not open document. Please try again.'));
        } finally {
            setDownloadingId(null);
        }
    }

    async function handlePreviewDocument(documentId: number, name: string) {
        setPreviewingId(documentId);
        try {
            const { downloadUrl } = await downloadMutation.mutateAsync({ documentId });
            setPreviewFile({ url: downloadUrl, name });
        } catch (error) {
            toast.error(
                getClientErrorMessage(error, 'Could not preview document. Please try again.'),
            );
        } finally {
            setPreviewingId(null);
        }
    }

    const form = useAppForm({
        defaultValues: {
            status: 'APPROVED' as ReviewDecisionStatus,
            feedback: '',
        },
        validators: {
            onSubmit: reviewCounselorFormSchema,
            onSubmitAsync: async ({ value }) => {
                try {
                    const result = await reviewMutation.mutateAsync({
                        counselorId,
                        status: value.status,
                        feedback: value.feedback.trim(),
                    });
                    toast.success(result.message);
                    return null;
                } catch (error) {
                    return {
                        form: getClientErrorMessage(
                            error,
                            'Could not submit review decision. Please try again.',
                        ),
                    };
                }
            },
        },
        onSubmit: async () => {
            await Promise.all([
                queryClient.invalidateQueries(trpc.counselors.pending.queryFilter()),
                queryClient.invalidateQueries(trpc.counselors.get.queryFilter({ id: counselorId })),
            ]);
            router.push(routes.counselors);
        },
    });

    const fullName = `${counselor.users.first_name} ${counselor.users.last_name}`.trim();
    const languages = counselor.users.profile?.languages ?? [];
    const specialties = counselor.specialties ?? [];
    const documents = counselor.documents ?? [];

    return (
        <div className="space-y-4">
            <Card size="sm">
                <CardHeader className="border-sidebar-border border-b">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <CardTitle className="flex flex-wrap items-center gap-2 text-xl">
                                {fullName}
                                <span
                                    className={cn(
                                        'rounded-md px-2 py-0.5 text-xs font-medium',
                                        STATUS_BADGE_STYLES[counselor.review_status],
                                    )}
                                >
                                    {counselor.review_status}
                                </span>
                            </CardTitle>
                            <CardDescription className="mt-1">
                                {counselor.users.email}
                            </CardDescription>
                        </div>
                        <span className="text-muted-foreground text-xs">
                            Applied {formatDate(counselor.users.created_at)}
                        </span>
                    </div>
                </CardHeader>

                <CardContent className="grid gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-3">
                    <DetailItem label="Professional Title" value={counselor.professional_title} />
                    <DetailItem label="License Number" value={counselor.license_number} />
                    <DetailItem
                        label="Gender"
                        value={counselor.users.profile?.gender?.toLowerCase()}
                    />
                    <DetailItem label="City" value={counselor.users.city} />
                    <DetailItem
                        label="Experience"
                        value={counselor.exp_years != null ? `${counselor.exp_years} years` : null}
                    />
                    <DetailItem
                        label="Session Rate"
                        value={counselor.price != null ? `${Number(counselor.price)} MAD` : null}
                    />
                    <DetailItem label="Other Specialties" value={counselor.other_specialties} />

                    <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                        <p className="text-muted-foreground text-xs font-medium">Specialties</p>
                        {specialties.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                                {specialties.map((item) => (
                                    <span
                                        key={item.specialty_id}
                                        className="bg-muted text-foreground rounded-md px-2 py-0.5 text-xs font-medium"
                                    >
                                        {item.specialty?.name ?? `#${item.specialty_id}`}
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <p className="text-muted-foreground text-sm">None provided</p>
                        )}
                    </div>

                    <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                        <p className="text-muted-foreground text-xs font-medium">Languages</p>
                        {languages.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                                {languages.map((item) => (
                                    <span
                                        key={item.language_id}
                                        className="bg-muted text-foreground rounded-md px-2 py-0.5 text-xs font-medium"
                                    >
                                        {item.language?.name ?? `#${item.language_id}`}
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <p className="text-muted-foreground text-sm">None provided</p>
                        )}
                    </div>
                </CardContent>
            </Card>

            {canReview && (
                <Card size="sm">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <FileText className="text-muted-foreground size-4" aria-hidden />
                            Verification Documents
                        </CardTitle>
                        <CardDescription>
                            Uploaded approval documents for this counselor application.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {documents.length === 0 ? (
                            <p className="text-muted-foreground text-sm">
                                No verification documents uploaded.
                            </p>
                        ) : (
                            <ul className="divide-sidebar-border divide-y">
                                {documents.map((doc) => {
                                    const isDownloading = downloadingId === doc.id;
                                    const isPreviewing = previewingId === doc.id;
                                    const docName = doc.name?.trim() || `${doc.document_type}.pdf`;
                                    return (
                                        <li
                                            key={doc.id}
                                            className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-foreground text-sm font-medium">
                                                    {DOCUMENT_TYPE_LABELS[doc.document_type]}
                                                </p>
                                                <p className="text-muted-foreground truncate text-xs">
                                                    {doc.name?.trim() || `${doc.document_type}`}
                                                </p>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={isPreviewing || isDownloading}
                                                    onClick={() =>
                                                        void handlePreviewDocument(doc.id, docName)
                                                    }
                                                    className="gap-1.5"
                                                >
                                                    {isPreviewing ? (
                                                        <Loader2
                                                            className="size-3.5 animate-spin"
                                                            aria-hidden
                                                        />
                                                    ) : (
                                                        <Eye className="size-3.5" aria-hidden />
                                                    )}
                                                    Preview
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={isDownloading || isPreviewing}
                                                    onClick={() => void handleOpenDocument(doc.id)}
                                                    className="gap-1.5"
                                                >
                                                    {isDownloading ? (
                                                        <Loader2
                                                            className="size-3.5 animate-spin"
                                                            aria-hidden
                                                        />
                                                    ) : (
                                                        <Download
                                                            className="size-3.5"
                                                            aria-hidden
                                                        />
                                                    )}
                                                    Download
                                                </Button>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </CardContent>
                </Card>
            )}

            {counselor.review_feedback.length > 0 && (
                <Card size="sm">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <MessageSquareWarning className="text-warning size-4" aria-hidden />
                            Previous Review Feedback
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="text-foreground list-disc space-y-1 ps-5 text-sm">
                            {counselor.review_feedback.map((entry, idx) => (
                                <li key={idx}>{entry}</li>
                            ))}
                        </ul>
                    </CardContent>
                </Card>
            )}

            {canReview && isPending && (
                <Card size="sm">
                    <CardHeader>
                        <CardTitle className="text-base">Review Decision</CardTitle>
                        <CardDescription>
                            Choose an outcome and leave feedback for the counselor.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <AppForm form={form} className="space-y-4">
                            <form.FormSubmitError />

                            <form.AppField name="status">
                                {(field) => (
                                    <Field>
                                        <FieldLabel>Decision</FieldLabel>
                                        <div className="flex flex-wrap gap-2">
                                            {DECISION_OPTIONS.map((option) => {
                                                const Icon = option.icon;
                                                const selected = field.state.value === option.value;
                                                return (
                                                    <Button
                                                        key={option.value}
                                                        type="button"
                                                        variant="outline"
                                                        aria-pressed={selected}
                                                        onClick={() =>
                                                            field.handleChange(option.value)
                                                        }
                                                        className={cn(
                                                            'h-9 gap-1.5 px-3',
                                                            selected && option.activeClassName,
                                                        )}
                                                    >
                                                        <Icon className="size-4" aria-hidden />
                                                        {option.label}
                                                    </Button>
                                                );
                                            })}
                                        </div>
                                    </Field>
                                )}
                            </form.AppField>

                            <form.AppField name="feedback">
                                {(field) => {
                                    const isInvalid =
                                        field.state.meta.isTouched && !field.state.meta.isValid;
                                    return (
                                        <Field data-invalid={isInvalid || undefined}>
                                            <FieldLabel htmlFor="review-feedback">
                                                Feedback *
                                            </FieldLabel>
                                            <textarea
                                                id="review-feedback"
                                                name={field.name}
                                                rows={4}
                                                value={field.state.value}
                                                onBlur={field.handleBlur}
                                                onChange={(event) =>
                                                    field.handleChange(event.target.value)
                                                }
                                                aria-invalid={isInvalid}
                                                placeholder="Explain your decision or list any requested changes..."
                                                className="bg-accent text-input placeholder:text-popover-foreground/70 focus-visible:ring-primary-light/30 aria-invalid:ring-destructive/20 w-full rounded-xl px-4 py-3 text-sm transition-colors outline-none focus-visible:ring-3 aria-invalid:ring-3"
                                            />
                                            {isInvalid && (
                                                <FieldError errors={field.state.meta.errors} />
                                            )}
                                        </Field>
                                    );
                                }}
                            </form.AppField>

                            <div className="flex justify-end">
                                <form.SubmitButton
                                    size="lg"
                                    submittingLabel="Submitting..."
                                    className="bg-neutral hover:bg-neutral-light h-11 px-6 text-white"
                                >
                                    Submit Review
                                </form.SubmitButton>
                            </div>
                        </AppForm>
                    </CardContent>
                </Card>
            )}

            {canReview && !isPending && (
                <Card size="sm">
                    <CardContent className="text-muted-foreground py-4 text-sm">
                        This application is currently <strong>{counselor.review_status}</strong> and
                        cannot be reviewed right now.
                    </CardContent>
                </Card>
            )}

            <FilePreviewDialog
                file={previewFile}
                onOpenChange={(open) => {
                    if (!open) setPreviewFile(null);
                }}
            />
        </div>
    );
}

function DetailItem({ label, value }: { label: string; value: string | null | undefined }) {
    return (
        <div className="space-y-0.5">
            <p className="text-muted-foreground text-xs font-medium">{label}</p>
            <p className="text-foreground text-sm">{value?.trim() || '—'}</p>
        </div>
    );
}

export { CounselorReviewDetails };
