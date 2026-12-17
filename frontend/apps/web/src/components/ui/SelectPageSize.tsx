'use client';

import { Rows3 } from 'lucide-react';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@repo/ui/components/ui/select';
import { cn } from '@repo/ui/lib/utils';
import { PAGE_SIZES } from '@/validation/pagination';

type SelectPageSizeProps = {
    value: number;
    onValueChange: (value: number) => void;
    label: string;
    optionLabel: (size: number) => string;
    className?: string;
};

function SelectPageSize({
    value,
    onValueChange,
    label,
    optionLabel,
    className,
}: SelectPageSizeProps) {
    const selected = PAGE_SIZES.find((size) => size === value) ?? PAGE_SIZES[0];

    return (
        <div className={cn('w-full shrink-0 sm:w-40', className)}>
            <span className="sr-only">{label}</span>
            <Select
                value={String(selected)}
                onValueChange={(next) => {
                    if (!next) return;
                    const size = Number(next);
                    if (!PAGE_SIZES.some((pageSize) => pageSize === size)) return;
                    onValueChange(size);
                }}
            >
                <SelectTrigger className="border-sidebar-border text-neutral-light focus-visible:ring-primary/30 h-12 w-full min-w-0 gap-2 rounded-xl border bg-white px-3.5 text-sm font-medium outline-none focus-visible:ring-3 data-[size=default]:h-12">
                    <Rows3 className="text-muted-foreground size-5" />
                    <SelectValue>{optionLabel(selected)}</SelectValue>
                </SelectTrigger>
                <SelectContent
                    align="start"
                    alignItemWithTrigger={false}
                    className="border-sidebar-border text-neutral-light rounded-xl border bg-white p-1 shadow-[0px_2px_8px_-2px_#1f29370a] ring-0"
                >
                    {PAGE_SIZES.map((size) => (
                        <SelectItem
                            key={size}
                            value={String(size)}
                            className="focus:bg-muted data-highlighted:bg-muted rounded-lg py-2.5 pr-8 pl-3 text-sm"
                        >
                            {optionLabel(size)}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

export { SelectPageSize };
export type { SelectPageSizeProps };
