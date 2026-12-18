import {
    Pagination as PaginationNav,
    PaginationContent,
    PaginationItem,
    PaginationNext,
    PaginationPrevious,
} from '@repo/ui/components/ui/pagination';
import { Link } from '@/i18n/navigation';

type PaginationProps = {
    page: number;
    totalPages: number;
    summary: string;
    hrefForPage: (page: number) => string;
};

function Pagination({ page, totalPages, summary, hrefForPage }: PaginationProps) {
    if (totalPages <= 1) {
        return null;
    }

    const hasPrev = page > 1;
    const hasNext = page < totalPages;

    return (
        <div className="flex flex-wrap items-center justify-end gap-3">
            <p className="text-muted-foreground text-sm">{summary}</p>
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
