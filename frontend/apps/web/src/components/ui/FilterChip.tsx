import type { ReactNode } from 'react';
import { cn } from '@repo/ui/lib/utils';
import { Link } from '@/i18n/navigation';

type FilterChipRowProps = {
    label: string;
    children: ReactNode;
    className?: string;
};

function FilterChipRow({ label, children, className }: FilterChipRowProps) {
    return (
        <div className={cn('flex flex-wrap items-center gap-2', className)}>
            <span className="text-foreground-light min-w-23.5 text-[11px] font-semibold tracking-[0.06em] uppercase">
                {label}
            </span>
            {children}
        </div>
    );
}

type FilterChipProps = {
    href: string;
    active: boolean;
    label: string;
    className?: string;
};

function FilterChip({ href, active, label, className }: FilterChipProps) {
    return (
        <Link
            href={href}
            className={cn(
                'inline-flex items-center rounded-full border px-3.5 py-1.5 text-xs font-medium tracking-[0.02em] transition-colors',
                active
                    ? 'border-primary bg-primary-lighter text-primary-light'
                    : 'border-sidebar-border text-neutral-light hover:border-primary/40 hover:bg-primary-lighter/50 bg-white',
                className,
            )}
            aria-current={active ? 'true' : undefined}
        >
            {label}
        </Link>
    );
}

export { FilterChip, FilterChipRow };
export type { FilterChipProps, FilterChipRowProps };
