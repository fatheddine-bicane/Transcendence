'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Eye, Loader2, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@repo/ui/components/ui/button';
import {
    FilePreviewDialog,
    type FilePreviewTarget,
} from '@repo/ui/components/ui/file-preview-dialog';
import { toast } from '@repo/ui/components/ui/toast';
import { UploadProgress } from '@repo/ui/components/ui/upload-progress';
import { useFileUpload } from '@repo/ui/hooks/use-file-upload';
import { useTRPC } from '@/trpc/client';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';

const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png'] as const;
const MAX_PROFILE_PICTURE_BYTES = 10 * 1024 * 1024;
type AllowedImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

function isAllowedImageMime(type: string): type is AllowedImageMime {
    return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(type);
}

function getInitials(firstName: string, lastName: string) {
    const first = firstName.trim().charAt(0);
    const last = lastName.trim().charAt(0);
    return `${first}${last}`.toUpperCase() || 'U';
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
    const router = useRouter();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const upload = useFileUpload();
    const [previewFile, setPreviewFile] = useState<FilePreviewTarget | null>(null);

    const { data: downloadData } = useQuery(
        trpc.documents.getDownloadUrl.queryOptions(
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
            toast.error('Please choose a JPEG or PNG image.');
            return;
        }
        if (file.size <= 0 || file.size >= MAX_PROFILE_PICTURE_BYTES) {
            toast.error('Image must be smaller than 10 MB.');
            return;
        }

        try {
            await upload.runUpload({
                previewFile: file,
                task: async (uploadToUrl) => {
                    const { documentId, uploadUrl } = await requestUploadMutation.mutateAsync({
                        name: file.name,
                        fileType: mimeType,
                        fileSize: file.size,
                    });

                    await uploadToUrl(
                        uploadUrl,
                        file,
                        mimeType,
                        'Could not upload profile photo. Please try again.',
                    );

                    await confirmUploadMutation.mutateAsync({ documentId });
                    await queryClient.invalidateQueries({ queryKey: trpc.auth.profile.queryKey() });
                    toast.success('Profile photo updated.');
                    router.refresh();
                },
            });
        } catch (error) {
            toast.error(
                getClientErrorMessage(error, 'Could not upload profile photo. Please try again.'),
            );
        } finally {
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
            toast.success('Profile photo removed.');
            router.refresh();
        } catch (error) {
            toast.error(
                getClientErrorMessage(error, 'Could not remove profile photo. Please try again.'),
            );
        }
    }

    const avatarLabel = getInitials(firstName, lastName);
    const busy = upload.isUploading || removeMutation.isPending;
    const displayUrl =
        upload.localPreviewUrl ??
        (profilePictureId != null ? downloadData?.downloadUrl : null) ??
        null;

    return (
        <div className="border-sidebar-border flex flex-wrap items-center gap-4 border-b pb-5">
            {displayUrl ? (
                <button
                    type="button"
                    onClick={() =>
                        setPreviewFile({
                            url: displayUrl,
                            name: 'Profile photo',
                            mimeType: 'image/png',
                        })
                    }
                    className="group relative shrink-0 rounded-full focus:outline-none"
                    aria-label="Preview profile photo"
                >
                    <Image
                        src={displayUrl}
                        alt="Profile photo"
                        width={64}
                        height={64}
                        unoptimized
                        className="border-sidebar-border size-16 rounded-full border object-cover"
                    />
                    <span className="bg-background/75 absolute inset-0 flex items-center justify-center rounded-full opacity-0 transition-opacity group-hover:opacity-100">
                        <Eye className="size-4" aria-hidden />
                    </span>
                </button>
            ) : (
                <div
                    className="border-sidebar-border bg-primary-lighter text-primary flex size-16 shrink-0 items-center justify-center rounded-full border text-base font-semibold"
                    aria-hidden
                >
                    {avatarLabel}
                </div>
            )}

            <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-sm font-medium">Profile photo</p>
                <p className="text-muted-foreground text-xs">JPEG or PNG, up to 10 MB.</p>
                {upload.isUploading ? (
                    <UploadProgress
                        progress={upload.progress}
                        label="Uploading…"
                        className="max-w-xs pt-1"
                    />
                ) : null}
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
                        {upload.isUploading ? (
                            <Loader2 className="size-4 animate-spin" />
                        ) : (
                            <Camera className="size-4" />
                        )}
                        {upload.isUploading
                            ? 'Uploading…'
                            : profilePictureId != null
                              ? 'Change photo'
                              : 'Upload photo'}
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
                            {removeMutation.isPending ? 'Removing…' : 'Remove'}
                        </Button>
                    ) : null}
                </div>
            </div>

            <FilePreviewDialog
                file={previewFile}
                onOpenChange={(open) => {
                    if (!open) setPreviewFile(null);
                }}
            />
        </div>
    );
}

export { ProfilePictureSection };
