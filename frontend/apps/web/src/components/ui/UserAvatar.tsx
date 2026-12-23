'use client';

import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@repo/ui/lib/utils';
import { useTRPC } from '@/trpc/client';

type UserAvatarProps = {
    profilePictureId?: number | null;
    fallback: string;
    alt: string;
    size?: number;
    className?: string;
};

function UserAvatar({ profilePictureId, fallback, alt, size = 64, className }: UserAvatarProps) {
    const trpc = useTRPC();
    const { data: downloadData } = useQuery(
        trpc.documents.downloadUrl.queryOptions(
            { documentId: profilePictureId ?? 0 },
            { enabled: profilePictureId != null },
        ),
    );

    if (profilePictureId != null && downloadData?.downloadUrl) {
        return (
            <Image
                src={downloadData.downloadUrl}
                alt={alt}
                width={size}
                height={size}
                unoptimized
                className={cn(
                    'border-sidebar-border shrink-0 rounded-full border object-cover',
                    className,
                )}
            />
        );
    }

    return (
        <div
            className={cn(
                'border-sidebar-border bg-primary-lighter text-primary flex shrink-0 items-center justify-center rounded-full border font-semibold',
                className,
            )}
            aria-hidden
        >
            {fallback}
        </div>
    );
}

export { UserAvatar };
