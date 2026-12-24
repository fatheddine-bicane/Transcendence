'use client';

import Image from 'next/image';
import { ExternalLink, FileText } from 'lucide-react';
import { Button } from '@repo/ui/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@repo/ui/components/ui/dialog';

type FilePreviewTarget = {
    url: string;
    name: string;
    mimeType?: string | null;
};

type FilePreviewDialogProps = {
    file: FilePreviewTarget | null;
    onOpenChange: (open: boolean) => void;
    openInNewTabLabel?: string;
    closeLabel?: string;
    unsupportedLabel?: string;
};

function resolvePreviewKind(name: string, mimeType?: string | null): 'image' | 'pdf' | 'other' {
    const normalizedMime = mimeType?.trim().toLowerCase() ?? '';
    if (normalizedMime.startsWith('image/')) return 'image';
    if (normalizedMime === 'application/pdf') return 'pdf';

    const cleanName = name.split('?')[0]?.trim().toLowerCase() ?? '';
    if (/\.(jpe?g|png|gif|webp)$/i.test(cleanName)) return 'image';
    if (/\.pdf$/i.test(cleanName)) return 'pdf';

    return 'other';
}

/**
 * Modal dialog for previewing uploaded images and PDF documents.
 */
function FilePreviewDialog({
    file,
    onOpenChange,
    openInNewTabLabel = 'Open in new tab',
    closeLabel = 'Close',
    unsupportedLabel = 'Preview is not available for this file type.',
}: FilePreviewDialogProps) {
    const kind = file ? resolvePreviewKind(file.name, file.mimeType) : 'other';

    return (
        <Dialog open={file !== null} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle className="truncate pr-8">{file?.name}</DialogTitle>
                </DialogHeader>

                {file ? (
                    <div className="bg-muted/40 flex max-h-[70vh] min-h-60 w-full items-center justify-center overflow-hidden rounded-lg border">
                        {kind === 'image' ? (
                            <div className="relative h-[70vh] w-full">
                                <Image
                                    src={file.url}
                                    alt={file.name}
                                    fill
                                    unoptimized
                                    className="object-contain"
                                />
                            </div>
                        ) : kind === 'pdf' ? (
                            <iframe
                                src={file.url}
                                title={file.name}
                                className="h-[70vh] w-full border-0"
                            />
                        ) : (
                            <div className="text-muted-foreground flex flex-col items-center gap-2 p-6 text-center text-sm">
                                <FileText className="size-8" aria-hidden />
                                <p>{unsupportedLabel}</p>
                            </div>
                        )}
                    </div>
                ) : null}

                <DialogFooter>
                    {file ? (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => window.open(file.url, '_blank', 'noopener,noreferrer')}
                            className="gap-1.5"
                        >
                            <ExternalLink className="size-4" aria-hidden />
                            {openInNewTabLabel}
                        </Button>
                    ) : null}
                    <Button type="button" onClick={() => onOpenChange(false)}>
                        {closeLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export { FilePreviewDialog };
export type { FilePreviewTarget };
