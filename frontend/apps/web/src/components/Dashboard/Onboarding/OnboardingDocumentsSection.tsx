'use client';

import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Check, Eye, FileUp, Loader2, Upload } from 'lucide-react';
import { Button } from '@repo/ui/components/ui/button';
import { Card, CardContent } from '@repo/ui/components/ui/card';
import {
    FilePreviewDialog,
    type FilePreviewTarget,
} from '@repo/ui/components/ui/file-preview-dialog';
import { toast } from '@repo/ui/components/ui/toast';
import { UploadProgress } from '@repo/ui/components/ui/upload-progress';
import { useFileUpload } from '@repo/ui/hooks/use-file-upload';
import type { CounselorApprovalDocumentType } from '@/lib/api/counselors/types';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import {
    ALLOWED_DOCUMENT_MIME_TYPES,
    MAX_DOCUMENT_SIZE_BYTES,
} from '@/validation/counselor-onboarding';
import { DOCUMENT_CARDS } from './constants';
import { OnboardingSectionCard } from './OnboardingSectionCard';

type AllowedMime = (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number];

function isAllowedMime(type: string): type is AllowedMime {
    return (ALLOWED_DOCUMENT_MIME_TYPES as readonly string[]).includes(type);
}

type UploadedDocSummary = {
    documentId: number;
    name: string;
};

type OnboardingDocumentsSectionProps = {
    latestDocumentByType: Map<CounselorApprovalDocumentType, UploadedDocSummary>;
    isEditable: boolean;
};

function OnboardingDocumentsSection({
    latestDocumentByType,
    isEditable,
}: OnboardingDocumentsSectionProps) {
    const t = useTranslations('counselorOnboardingPage.documents');
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const upload = useFileUpload<CounselorApprovalDocumentType>();
    const [previewingType, setPreviewingType] = useState<CounselorApprovalDocumentType | null>(
        null,
    );
    const [previewFile, setPreviewFile] = useState<FilePreviewTarget | null>(null);
    const fileInputRefs = useRef<
        Partial<Record<CounselorApprovalDocumentType, HTMLInputElement | null>>
    >({});

    const requestUploadMutation = useMutation(trpc.documents.requestUploadUrl.mutationOptions());
    const confirmUploadMutation = useMutation(trpc.documents.confirmUploaded.mutationOptions());

    async function handleFileSelected(docType: CounselorApprovalDocumentType, file: File | null) {
        if (!file || !isEditable) return;

        const mimeType = file.type.trim().toLowerCase();
        if (!isAllowedMime(mimeType)) {
            toast.error(t('invalidType'));
            return;
        }
        if (file.size <= 0 || file.size >= MAX_DOCUMENT_SIZE_BYTES) {
            toast.error(t('invalidSize'));
            return;
        }

        try {
            await upload.runUpload({
                key: docType,
                task: async (uploadToUrl) => {
                    const { documentId, uploadUrl } = await requestUploadMutation.mutateAsync({
                        documentType: docType,
                        name: file.name,
                        fileType: mimeType,
                        fileSize: file.size,
                    });

                    await uploadToUrl(uploadUrl, file, mimeType, t('uploadFailed'));
                    await confirmUploadMutation.mutateAsync({ documentId });
                    await Promise.all([
                        queryClient.invalidateQueries(trpc.documents.approval.queryFilter()),
                        queryClient.invalidateQueries(trpc.counselors.myReview.queryFilter()),
                    ]);
                    toast.success(t('uploadSuccess'));
                },
            });
        } catch (error) {
            toast.error(getClientErrorMessage(error, t('uploadFailed')));
        } finally {
            const input = fileInputRefs.current[docType];
            if (input) {
                input.value = '';
            }
        }
    }

    async function handlePreview(docType: CounselorApprovalDocumentType, doc: UploadedDocSummary) {
        setPreviewingType(docType);
        try {
            const { downloadUrl } = await queryClient.fetchQuery(
                trpc.documents.downloadUrl.queryOptions({ documentId: doc.documentId }),
            );
            setPreviewFile({ url: downloadUrl, name: doc.name });
        } catch (error) {
            toast.error(getClientErrorMessage(error, t('previewFailed')));
        } finally {
            setPreviewingType(null);
        }
    }

    return (
        <OnboardingSectionCard
            eyebrow={t('eyebrow')}
            title={t('title')}
            description={t('description')}
            icon={FileUp}
        >
            <div className="grid gap-5 pt-1 md:grid-cols-3">
                {DOCUMENT_CARDS.map((docCard) => {
                    const Icon = docCard.icon;
                    const uploaded = latestDocumentByType.get(docCard.type);
                    const isUploading = upload.uploadingKey === docCard.type;
                    const isPreviewLoading = previewingType === docCard.type;

                    return (
                        <Card
                            key={docCard.type}
                            size="sm"
                            className="bg-accent rounded-xl border-0 shadow-none"
                        >
                            <CardContent className="flex flex-1 flex-col justify-between gap-6">
                                <div className="flex flex-col items-center gap-2 text-center">
                                    <div className="text-secondary flex size-12 items-center justify-center rounded-full bg-white shadow-xs">
                                        <Icon className="size-5" aria-hidden />
                                    </div>
                                    <h3 className="text-neutral-light pt-1 text-lg leading-snug font-semibold">
                                        {t(`items.${docCard.type}.title`)}
                                    </h3>
                                    <p className="text-foreground text-sm leading-5">
                                        {t(`items.${docCard.type}.description`)}
                                    </p>
                                </div>

                                <div className="flex flex-col items-center gap-2">
                                    <input
                                        ref={(node) => {
                                            fileInputRefs.current[docCard.type] = node;
                                        }}
                                        type="file"
                                        accept={ALLOWED_DOCUMENT_MIME_TYPES.join(',')}
                                        className="hidden"
                                        onChange={(event) => {
                                            const file = event.target.files?.[0] ?? null;
                                            void handleFileSelected(docCard.type, file);
                                        }}
                                    />
                                    {isUploading ? (
                                        <UploadProgress
                                            progress={upload.progress}
                                            label={t('uploading')}
                                        />
                                    ) : null}
                                    {uploaded && (
                                        <>
                                            <span className="bg-secondary-lighter text-secondary inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold">
                                                <Check className="size-3 shrink-0" aria-hidden />
                                                <span className="truncate">{uploaded.name}</span>
                                            </span>
                                            <div className="flex w-full items-center gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    disabled={isPreviewLoading || isUploading}
                                                    onClick={() =>
                                                        void handlePreview(docCard.type, uploaded)
                                                    }
                                                    className="h-9 flex-1 gap-1.5 rounded-lg bg-white"
                                                >
                                                    {isPreviewLoading ? (
                                                        <Loader2
                                                            className="size-4 animate-spin"
                                                            aria-hidden
                                                        />
                                                    ) : (
                                                        <Eye className="size-4" aria-hidden />
                                                    )}
                                                    {t('preview')}
                                                </Button>
                                                {isEditable && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        disabled={isUploading}
                                                        onClick={() =>
                                                            fileInputRefs.current[
                                                                docCard.type
                                                            ]?.click()
                                                        }
                                                        className="bg-background text-neutral-light hover:bg-muted h-9 flex-1 rounded-lg"
                                                    >
                                                        {isUploading ? (
                                                            <>
                                                                <Loader2
                                                                    className="size-4 animate-spin"
                                                                    aria-hidden
                                                                />
                                                                {t('uploading')}
                                                            </>
                                                        ) : (
                                                            t('replace')
                                                        )}
                                                    </Button>
                                                )}
                                            </div>
                                        </>
                                    )}

                                    {!uploaded && (
                                        <>
                                            <Button
                                                type="button"
                                                disabled={!isEditable || isUploading}
                                                onClick={() =>
                                                    fileInputRefs.current[docCard.type]?.click()
                                                }
                                                className="bg-secondary hover:bg-secondary/90 h-9 w-full rounded-lg text-white"
                                            >
                                                {isUploading ? (
                                                    <>
                                                        <Loader2
                                                            className="size-4 animate-spin"
                                                            aria-hidden
                                                        />
                                                        {t('uploading')}
                                                    </>
                                                ) : (
                                                    <>
                                                        <Upload className="size-4" aria-hidden />
                                                        {t(`items.${docCard.type}.upload`)}
                                                    </>
                                                )}
                                            </Button>
                                            <span className="text-foreground text-[11px] font-semibold tracking-wide">
                                                {t('maxSize')}
                                            </span>
                                        </>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            <FilePreviewDialog
                file={previewFile}
                onOpenChange={(open) => {
                    if (!open) setPreviewFile(null);
                }}
                openInNewTabLabel={t('openInNewTab')}
                closeLabel={t('close')}
                unsupportedLabel={t('unsupportedPreview')}
            />
        </OnboardingSectionCard>
    );
}

export { OnboardingDocumentsSection };
export type { UploadedDocSummary };
