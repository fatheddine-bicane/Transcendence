'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Button } from '@repo/ui/components/ui/button';
import { cn } from '@repo/ui/lib/utils';
import { UserAvatar } from '@/components/ui/UserAvatar';
import { Link } from '@/i18n/navigation';
import type { CounselorDto } from '@/lib/api/counselors';
import { routes } from '@/lib/routes';
import { initials } from '@/lib/utils';

const SESSION_MINUTES = 50;

type CounselorCardProps = {
    counselor: CounselorDto;
    matchPercent?: number;
};

function CounselorCard({ counselor, matchPercent }: CounselorCardProps) {
    const t = useTranslations('counselorsPage.card');
    const fullName = `${counselor.firstName} ${counselor.lastName}`;
    const isMatch = matchPercent != null;

    return (
        <article
            className={cn(
                'flex h-full flex-col justify-between rounded-2xl border bg-white p-5 shadow-[0px_2px_8px_-2px_#1f29370a]',
                isMatch ? 'border-primary/30' : 'border-sidebar-border',
            )}
        >
            <div className="flex flex-col gap-3 pb-5">
                {isMatch && (
                    <div className="flex items-center justify-between gap-2">
                        <p className="bg-primary rounded-full px-3 py-1 text-xs font-semibold tracking-[0.02em] text-white">
                            {t('matchPercent', { percent: matchPercent })}
                        </p>
                    </div>
                )}

                <div className="flex items-center gap-3.5">
                    <UserAvatar
                        profilePictureId={counselor.profilePictureId}
                        fallback={initials(counselor.firstName, counselor.lastName)}
                        alt={fullName}
                        size={64}
                        className="size-16 text-base"
                    />

                    <div className="min-w-0 pt-px">
                        <p className="bg-primary-lighter text-primary-light inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium tracking-[0.02em]">
                            <Image
                                src="/icons/sgg-verified.svg"
                                alt=""
                                width={13}
                                height={12}
                                className="shrink-0"
                                aria-hidden
                            />
                            {t('verified')}
                        </p>
                        <h2 className="text-neutral-light mt-1 truncate text-lg leading-6.5 font-semibold">
                            {fullName}
                        </h2>
                        <p className="text-foreground text-sm leading-5">{t('role')}</p>
                    </div>
                </div>

                {!isMatch && counselor.expYears != null && (
                    <p className="text-foreground text-xs font-medium tracking-[0.02em]">
                        {t('experience', { years: counselor.expYears })}
                    </p>
                )}

                {counselor.languages.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5">
                        {counselor.languages.map((language) => (
                            <li
                                key={language}
                                className="bg-background text-popover-foreground rounded-lg px-2.5 py-1 text-xs font-medium tracking-[0.02em]"
                            >
                                {language}
                            </li>
                        ))}
                    </ul>
                )}

                {!isMatch && counselor.specialties.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5">
                        {counselor.specialties.map((specialty) => (
                            <li
                                key={specialty}
                                className="border-sidebar-border text-neutral-light rounded-full border px-2.75 py-0.75 text-xs font-medium tracking-[0.02em]"
                            >
                                {specialty}
                            </li>
                        ))}
                    </ul>
                )}

                {!isMatch && counselor.bio && (
                    <p className="text-foreground line-clamp-2 text-sm leading-5 italic">
                        &ldquo;{counselor.bio}&rdquo;
                    </p>
                )}

                <p
                    className={
                        counselor.openSlotCount > 0
                            ? 'text-primary text-xs font-medium tracking-[0.02em]'
                            : 'text-muted-foreground text-xs font-medium tracking-[0.02em]'
                    }
                >
                    {t('openSlots', { count: counselor.openSlotCount })}
                </p>
            </div>

            <div className="border-sidebar-border flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                <div className="min-w-0">
                    {counselor.price != null ? (
                        <p className="text-neutral-light text-lg leading-6.5 font-semibold">
                            {t('priceAmount', { price: counselor.price })}
                            <span className="text-foreground text-sm font-normal">
                                {' '}
                                {t('priceDuration', { minutes: SESSION_MINUTES })}
                            </span>
                        </p>
                    ) : (
                        <p className="text-foreground text-sm font-medium">
                            {t('priceUnavailable')}
                        </p>
                    )}
                </div>

                <div className="flex items-center gap-3">
                    <Button
                        variant="ghost"
                        className="text-popover-foreground h-auto px-0 py-0 text-sm font-medium hover:bg-transparent"
                        nativeButton={false}
                        render={<Link href={routes.counselor(counselor.counselorId)} />}
                    >
                        {t('viewProfile')}
                    </Button>
                    <Button
                        className="bg-primary hover:bg-primary/90 h-auto rounded-xl px-4 py-2.5 text-sm font-medium text-white"
                        nativeButton={false}
                        render={
                            <Link href={`${routes.counselor(counselor.counselorId)}#open-slots`} />
                        }
                    >
                        {t('bookSession')}
                    </Button>
                </div>
            </div>
        </article>
    );
}

export { CounselorCard };
