import Link from 'next/link';
import {
    Pagination as PaginationNav,
    PaginationContent,
    PaginationItem,
    PaginationNext,
    PaginationPrevious,
} from '@repo/ui/components/ui/pagination';

type PaginationProps = {
    page: number;
    totalPages: number;
    total: number;
    itemLabel: string;
    hrefForPage: (page: number) => string;
};

function Pagination({ page, totalPages, total, itemLabel, hrefForPage }: PaginationProps) {
    if (totalPages <= 1) {
        return null;
    }

    const hasPrev = page > 1;
    const hasNext = page < totalPages;

    return (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground text-sm">
                Page {page} of {totalPages} · {total} {itemLabel}
            </p>
            <PaginationNav className="mx-0 w-auto justify-end">
                <PaginationContent>
                    <PaginationItem>
                        {hasPrev ? (
                            <PaginationPrevious render={<Link href={hrefForPage(page - 1)} />} />
                        ) : (
                            <PaginationPrevious disabled />
                        )}
                    </PaginationItem>
                    <PaginationItem>
                        {hasNext ? (
                            <PaginationNext render={<Link href={hrefForPage(page + 1)} />} />
                        ) : (
                            <PaginationNext disabled />
                        )}
                    </PaginationItem>
                </PaginationContent>
            </PaginationNav>
        </div>
    );
}

export { Pagination };
