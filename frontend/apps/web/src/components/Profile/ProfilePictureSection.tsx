'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@repo/ui/components/ui/button';
import { toast } from '@repo/ui/components/ui/toast';
import { useRouter } from '@/i18n/navigation';
import { initials } from '@/lib/utils';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import { MAX_DOCUMENT_SIZE_BYTES } from '@/validation/counselor-onboarding';

const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
type AllowedImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

function isAllowedImageMime(type: string): type is AllowedImageMime {
    return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(type);
}

type ProfilePictureSectionProps = {
    firstName: string;
    lastName: string;
    profilePictureId: number | null;
};

function ProfilePictureSection({
    firstName,
    lastName,
    profilePictureId,
}: ProfilePictureSectionProps) {
    const t = useTranslations('profilePage.picture');
    const router = useRouter();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [isUploading, setIsUploading] = useState(false);

    const { data: downloadData } = useQuery(
        trpc.documents.downloadUrl.queryOptions(
            { documentId: profilePictureId ?? 0 },
            { enabled: profilePictureId != null },
        ),
    );

    const requestUploadMutation = useMutation(
        trpc.documents.requestProfilePictureUploadUrl.mutationOptions(),
    );
    const confirmUploadMutation = useMutation(trpc.documents.confirmUploaded.mutationOptions());
    const removeMutation = useMutation(trpc.documents.remove.mutationOptions());

    async function handleFileSelected(file: File | null) {
        if (!file) return;

        const mimeType = file.type.trim().toLowerCase();
        if (!isAllowedImageMime(mimeType)) {
            toast.error(t('invalidType'));
            return;
        }
        if (file.size <= 0 || file.size >= MAX_DOCUMENT_SIZE_BYTES) {
            toast.error(t('invalidSize'));
            return;
        }

        setIsUploading(true);
        try {
            const { documentId, uploadUrl } = await requestUploadMutation.mutateAsync({
                name: file.name,
                fileType: mimeType,
                fileSize: file.size,
            });

            const uploadResponse = await fetch(uploadUrl, {
                method: 'PUT',
                headers: { 'Content-Type': mimeType },
                body: file,
            });
            if (!uploadResponse.ok) {
                throw new Error(t('uploadFailed'));
            }

            await confirmUploadMutation.mutateAsync({ documentId });
            await queryClient.invalidateQueries({ queryKey: trpc.auth.profile.queryKey() });
            toast.success(t('uploadSuccess'));
            router.refresh();
        } catch (error) {
            toast.error(getClientErrorMessage(error, t('uploadFailed')));
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    }

    async function handleRemove() {
        if (profilePictureId == null) return;
        try {
            await removeMutation.mutateAsync({ documentId: profilePictureId });
            await queryClient.invalidateQueries({ queryKey: trpc.auth.profile.queryKey() });
            toast.success(t('removeSuccess'));
            router.refresh();
        } catch (error) {
            toast.error(getClientErrorMessage(error, t('removeFailed')));
        }
    }

    const avatarLabel = initials(firstName, lastName) || 'U';
    const busy = isUploading || removeMutation.isPending;

    return (
        <div className="border-sidebar-border flex flex-wrap items-center gap-4 border-b pb-5">
            {profilePictureId != null && downloadData?.downloadUrl ? (
                <Image
                    src={downloadData.downloadUrl}
                    alt={t('label')}
                    width={64}
                    height={64}
                    unoptimized
                    className="border-sidebar-border size-16 shrink-0 rounded-full border object-cover"
                />
            ) : (
                <div
                    className="border-sidebar-border bg-primary-lighter text-primary flex size-16 shrink-0 items-center justify-center rounded-full border text-base font-semibold"
                    aria-hidden
                >
                    {avatarLabel}
                </div>
            )}

            <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-sm font-medium">{t('label')}</p>
                <p className="text-muted-foreground text-xs">{t('hint')}</p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept={ALLOWED_IMAGE_MIME_TYPES.join(',')}
                        className="sr-only"
                        disabled={busy}
                        onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
                    />
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => fileInputRef.current?.click()}
                        className="gap-1.5"
                    >
                        {isUploading ? (
                            <Loader2 className="size-4 animate-spin" />
                        ) : (
                            <Camera className="size-4" />
                        )}
                        {isUploading
                            ? t('uploading')
                            : profilePictureId != null
                              ? t('change')
                              : t('upload')}
                    </Button>

                    {profilePictureId != null ? (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={handleRemove}
                            className="text-destructive hover:text-destructive gap-1.5"
                        >
                            {removeMutation.isPending ? (
                                <Loader2 className="size-4 animate-spin" />
                            ) : (
                                <Trash2 className="size-4" />
                            )}
                            {removeMutation.isPending ? t('removing') : t('remove')}
                        </Button>
                    ) : null}
                </div>
            </div>
        </div>
    );
}

export { ProfilePictureSection };
