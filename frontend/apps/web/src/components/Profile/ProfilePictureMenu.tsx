'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Camera, UserRound } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@repo/ui/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@repo/ui/components/ui/dialog';
import { SidebarMenuButton, SidebarMenuItem, useSidebar } from '@repo/ui/components/ui/sidebar';
import { toast } from '@repo/ui/components/ui/toast';
import { useTRPC } from '@/trpc/client';
import { ProfilePicture } from './ProfilePicture';
import { preparePicture } from './prepare-picture';

type Picture = Awaited<ReturnType<typeof preparePicture>>;

type Role = 'patient' | 'counselor';
const PictureContext = createContext<{
    currentId: number | null;
    openEditor: (role: Role) => void;
} | null>(null);

export function AccountPicture({ initials }: { initials: string }) {
    const picture = useContext(PictureContext);
    return (
        <ProfilePicture
            pictureId={picture?.currentId ?? null}
            className="size-6 text-xs"
            fallback={initials}
        />
    );
}

export function ProfilePictureMenu({
    counselor,
    inline = false,
}: {
    counselor: boolean;
    inline?: boolean;
}) {
    const t = useTranslations('profilePicture');
    const picture = useContext(PictureContext);
    const { setOpenMobile } = useSidebar();
    if (!picture) throw new Error('ProfilePictureMenu requires ProfilePictureProvider');
    const { currentId } = picture;
    const openEditor = () => {
        setOpenMobile(false);
        picture.openEditor(counselor ? 'counselor' : 'patient');
    };
    return inline ? (
        <button
            type="button"
            className="relative shrink-0 rounded-full"
            aria-label={t('label')}
            onClick={openEditor}
        >
            <ProfilePicture pictureId={currentId} className="size-16" fallback={<UserRound />} />
            <span className="bg-primary absolute end-0 bottom-0 rounded-full p-1.5 text-white">
                <Camera className="size-3.5" aria-hidden />
            </span>
        </button>
    ) : (
        <SidebarMenuItem>
            <SidebarMenuButton tooltip={t('label')} onClick={openEditor}>
                {currentId ? (
                    <ProfilePicture
                        pictureId={currentId}
                        fallback={<Camera className="size-4" />}
                        className="size-5"
                    />
                ) : (
                    <Camera />
                )}
                <span>{t('label')}</span>
            </SidebarMenuButton>
        </SidebarMenuItem>
    );
}

// The sidebar remounts at mobile widths. Keep the editor and its preview in the layout.
export function ProfilePictureProvider({ children }: { children: ReactNode }) {
    const t = useTranslations('profilePicture');
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const fileInput = useRef<HTMLInputElement>(null);
    const [role, setRole] = useState<Role | null>(null);
    const [pending, setPending] = useState<Picture | null>(null);
    const [removing, setRemoving] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const picture = useQuery(
        trpc.documents.profilePicture.queryOptions(undefined, { gcTime: 0, staleTime: 0 }),
    );
    const request = useMutation(trpc.documents.requestUploadUrl.mutationOptions());
    const confirm = useMutation(trpc.documents.confirmUploaded.mutationOptions());
    const remove = useMutation(trpc.documents.delete.mutationOptions());

    useEffect(
        () => () => {
            if (pending) URL.revokeObjectURL(pending.preview);
        },
        [pending],
    );

    function close() {
        setRole(null);
        setPending(null);
        setRemoving(false);
        setError('');
    }

    async function choose(file: File) {
        setBusy(true);
        setPending(null);
        setError('');
        try {
            setPending(await preparePicture(file));
        } catch {
            setError(t('invalid'));
        } finally {
            setBusy(false);
        }
    }

    async function save() {
        setBusy(true);
        setError('');
        try {
            if (removing && picture.data != null) {
                await remove.mutateAsync({ documentId: picture.data });
            } else if (pending) {
                const { documentId, uploadUrl } = await request.mutateAsync({
                    documentType: 'PROFILE_PICTURE',
                    fileType: pending.type,
                    fileSize: pending.blob.size,
                });
                const response = await fetch(uploadUrl, {
                    method: 'PUT',
                    headers: { 'Content-Type': pending.type },
                    body: pending.blob,
                });
                if (!response.ok) throw new Error('Upload failed');
                await confirm.mutateAsync({ documentId });
            } else return;
            await queryClient.invalidateQueries(trpc.documents.profilePicture.queryFilter());
            toast.success(t(removing ? 'removed' : 'saved'));
            close();
        } catch {
            setError(t('failed'));
            await picture.refetch();
        } finally {
            setBusy(false);
        }
    }

    return (
        <PictureContext value={{ currentId: picture.data ?? null, openEditor: setRole }}>
            {children}
            <Dialog
                open={role !== null}
                onOpenChange={(value) => {
                    if (!value && !busy) close();
                }}
            >
                <DialogContent
                    className="max-h-[90dvh] overflow-y-auto sm:max-w-md"
                    showCloseButton={!busy}
                >
                    <DialogHeader>
                        <DialogTitle>{t('label')}</DialogTitle>
                        <DialogDescription>{t(role ?? 'patient')}</DialogDescription>
                    </DialogHeader>
                    <div className="grid justify-items-center gap-4">
                        {pending ? (
                            <Image
                                unoptimized
                                width={144}
                                height={144}
                                className="size-36 rounded-full object-cover"
                                alt={t('preview')}
                                src={pending.preview}
                            />
                        ) : (
                            <ProfilePicture
                                pictureId={picture.data ?? null}
                                fallback={<UserRound className="size-14" />}
                                className="size-36"
                            />
                        )}
                        {picture.isError ? (
                            <Button onClick={() => void picture.refetch()}>{t('retry')}</Button>
                        ) : removing ? (
                            <p>{t('confirm')}</p>
                        ) : (
                            <>
                                <input
                                    type="file"
                                    hidden
                                    ref={fileInput}
                                    accept="image/jpeg,image/png"
                                    aria-label={t('choose')}
                                    onChange={(event) => {
                                        const file = event.target.files?.[0];
                                        event.target.value = '';
                                        if (file) void choose(file);
                                    }}
                                />
                                <Button
                                    variant="outline"
                                    disabled={busy || picture.isPending}
                                    onClick={() => fileInput.current?.click()}
                                >
                                    <Camera aria-hidden />
                                    {t('choose')}
                                </Button>
                                <p className="text-muted-foreground text-center text-xs">
                                    {t('hint')}
                                </p>
                            </>
                        )}
                    </div>
                    {error && (
                        <p role="alert" className="text-destructive text-sm">
                            {error}
                        </p>
                    )}
                    <DialogFooter>
                        {picture.data && !pending && !removing && (
                            <Button
                                variant="ghost"
                                disabled={busy}
                                className="text-destructive"
                                onClick={() => {
                                    setRemoving(true);
                                    setError('');
                                }}
                            >
                                {t('remove')}
                            </Button>
                        )}
                        <Button variant="outline" disabled={busy} onClick={close}>
                            {t('cancel')}
                        </Button>
                        {(pending || removing) && (
                            <Button
                                disabled={busy}
                                variant={removing ? 'destructive' : 'default'}
                                onClick={save}
                            >
                                {t(busy ? 'saving' : removing ? 'remove' : 'save')}
                            </Button>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </PictureContext>
    );
}
