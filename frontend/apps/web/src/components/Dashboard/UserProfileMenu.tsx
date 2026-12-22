'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, User } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@repo/ui/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@repo/ui/components/ui/popover';
import { Separator } from '@repo/ui/components/ui/separator';
import { Link } from '@/i18n/navigation';
import { routes } from '@/lib/routes';
import { useTRPC } from '@/trpc/client';

type UserProfileMenuProps = {
    firstName: string;
    lastName: string;
    email: string;
    profilePictureId?: number | null;
};

function getInitials(firstName: string, lastName: string) {
    const first = firstName.trim().charAt(0);
    const last = lastName.trim().charAt(0);
    return `${first}${last}`.toUpperCase() || 'U';
}

function UserProfileMenu({
    firstName,
    lastName,
    email,
    profilePictureId = null,
}: UserProfileMenuProps) {
    const t = useTranslations('profileMenu');
    const trpc = useTRPC();
    const [open, setOpen] = useState(false);
    const fullName = `${firstName} ${lastName}`.trim() || email || t('viewProfile');
    const initials = getInitials(firstName, lastName);

    const { data: downloadData } = useQuery(
        trpc.documents.downloadUrl.queryOptions(
            { documentId: profilePictureId ?? 0 },
            { enabled: profilePictureId != null },
        ),
    );

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="gap-2 px-2"
                        aria-label={t('accountMenu')}
                    />
                }
            >
                {profilePictureId != null && downloadData?.downloadUrl ? (
                    <Image
                        src={downloadData.downloadUrl}
                        alt={fullName}
                        width={24}
                        height={24}
                        unoptimized
                        className="size-6 shrink-0 rounded-full object-cover"
                    />
                ) : (
                    <span className="bg-primary/10 text-primary flex size-6 items-center justify-center rounded-full text-xs font-semibold">
                        {initials}
                    </span>
                )}
                <span className="hidden max-w-36 truncate text-sm font-medium sm:inline">
                    {fullName}
                </span>
                <ChevronDown className="text-muted-foreground size-3.5" />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-56 p-1.5">
                <div className="px-2 py-1.5">
                    <p className="truncate text-sm font-medium">{fullName}</p>
                    <p className="text-muted-foreground truncate text-xs">{email}</p>
                </div>
                <Separator className="my-1" />
                <Link
                    href={routes.profile}
                    onClick={() => setOpen(false)}
                    className="hover:bg-accent hover:text-accent-foreground flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors"
                >
                    <User className="size-4" />
                    {t('viewProfile')}
                </Link>
            </PopoverContent>
        </Popover>
    );
}

export { UserProfileMenu };
