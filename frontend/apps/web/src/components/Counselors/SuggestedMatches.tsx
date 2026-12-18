'use client';

import { useRef } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@repo/ui/components/ui/button';
import { CounselorCard } from '@/components/Counselors/CounselorCard';
import { formatMatchedFor, SUGGESTIONS_LIMIT } from '@/lib/matching';
import { useTRPC } from '@/trpc/client';

function SuggestedMatches() {
    const t = useTranslations('counselorsPage.matches');
    const trpc = useTRPC();
    const scrollerRef = useRef<HTMLUListElement>(null);
    const { data } = useSuspenseQuery(
        trpc.matching.suggestions.queryOptions({ limit: SUGGESTIONS_LIMIT }),
    );

    if (data.counselors.length === 0) {
        return null;
    }

    function scrollByCard(direction: -1 | 1) {
        const scroller = scrollerRef.current;
        if (!scroller) return;
        const card = scroller.querySelector('li');
        const delta = (card?.clientWidth ?? 320) + 24;
        const rtl = getComputedStyle(scroller).direction === 'rtl';
        scroller.scrollBy({ left: (rtl ? -direction : direction) * delta, behavior: 'smooth' });
    }

    const matchedFor = formatMatchedFor(data.matchedFor);

    return (
        <section className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="font-jakarta text-neutral-light text-2xl font-semibold">
                            {t('title')}
                        </h2>
                        <p className="bg-primary-lighter text-primary-light rounded-full px-3 py-1 text-xs font-semibold tracking-[0.02em]">
                            {t('badge', { count: data.counselors.length })}
                        </p>
                    </div>
                    {matchedFor && (
                        <p className="text-foreground text-sm">
                            {t('matchedFor')}{' '}
                            <span className="text-neutral-light font-medium">{matchedFor}</span>
                        </p>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="border-sidebar-border size-10 rounded-full bg-white"
                        onClick={() => scrollByCard(-1)}
                        aria-label={t('previous')}
                    >
                        <ChevronLeft className="size-5 rtl:rotate-180" />
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="border-sidebar-border size-10 rounded-full bg-white"
                        onClick={() => scrollByCard(1)}
                        aria-label={t('next')}
                    >
                        <ChevronRight className="size-5 rtl:rotate-180" />
                    </Button>
                </div>
            </div>

            <ul
                ref={scrollerRef}
                className="flex snap-x snap-mandatory scrollbar-none gap-6 overflow-x-auto pb-1"
            >
                {data.counselors.map((counselor) => (
                    <li
                        key={counselor.counselorId}
                        className="w-[min(100%,24rem)] shrink-0 snap-start sm:w-[calc((100%-3rem)/2)] xl:w-[calc((100%-3rem)/3)]"
                    >
                        <CounselorCard
                            counselor={counselor}
                            matchPercent={counselor.matchPercent}
                        />
                    </li>
                ))}
            </ul>
        </section>
    );
}

export { SuggestedMatches };
