'use client';

import { useState, type ReactNode } from 'react';
import Image from 'next/image';
import { cn } from '@repo/ui/lib/utils';

type ProfilePictureProps = {
    pictureId: number | null;
    fallback: ReactNode;
    className: string;
};

export function ProfilePicture({ pictureId, fallback, className }: ProfilePictureProps) {
    const [failedId, setFailedId] = useState<number | null>(null);

    return (
        <span
            aria-hidden
            className={cn(
                'bg-primary-lighter text-primary relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold',
                className,
            )}
        >
            {pictureId != null && pictureId !== failedId ? (
                <Image
                    unoptimized
                    fill
                    alt=""
                    src={`/api/documents/${pictureId}/download`}
                    className="object-cover"
                    onError={() => setFailedId(pictureId)}
                />
            ) : (
                fallback
            )}
        </span>
    );
}
