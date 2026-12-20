'use client';

import type { ReactNode } from 'react';
import { ListFilter } from 'lucide-react';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@repo/ui/components/ui/select';
import { cn } from '@repo/ui/lib/utils';

type FilterSelectOption<T extends string> = {
    value: T;
    label: string;
};

type FilterSelectProps<T extends string> = {
    value: T;
    options: readonly FilterSelectOption<T>[];
    onValueChange: (value: T) => void;
    label: string;
    id?: string;
    disabled?: boolean;
    className?: string;
    triggerClassName?: string;
    contentClassName?: string;
    /** Pass `null` to hide the leading icon. Defaults to ListFilter. */
    startIcon?: ReactNode | null;
};

function FilterSelect<T extends string>({
    value,
    options,
    onValueChange,
    label,
    id,
    disabled,
    className,
    triggerClassName,
    contentClassName,
    startIcon,
}: FilterSelectProps<T>) {
    const selectedLabel = options.find((option) => option.value === value)?.label ?? value;

    let resolvedIcon: ReactNode = <ListFilter className="text-muted-foreground size-5" />;
    if (startIcon === null) {
        resolvedIcon = null;
    } else if (startIcon !== undefined) {
        resolvedIcon = startIcon;
    }

    return (
        <div className={cn('w-full shrink-0 sm:w-64', className)}>
            <span className="sr-only">{label}</span>
            <Select
                value={value}
                disabled={disabled}
                onValueChange={(next) => {
                    if (next == null) return;
                    onValueChange(next as T);
                }}
            >
                <SelectTrigger
                    id={id}
                    className={cn(
                        'border-sidebar-border text-neutral-light focus-visible:ring-primary/30 h-12 w-full min-w-0 gap-2 rounded-xl border bg-white px-3.5 text-sm font-medium outline-none focus-visible:ring-3 data-[size=default]:h-12',
                        triggerClassName,
                    )}
                >
                    {resolvedIcon}
                    <SelectValue>{selectedLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent
                    align="start"
                    alignItemWithTrigger={false}
                    className={cn(
                        'border-sidebar-border text-neutral-light rounded-xl border bg-white p-1 shadow-[0px_2px_8px_-2px_#1f29370a] ring-0',
                        contentClassName,
                    )}
                >
                    {options.map((option) => (
                        <SelectItem
                            key={option.value}
                            value={option.value}
                            className="focus:bg-muted data-highlighted:bg-muted rounded-lg py-2.5 pr-8 pl-3 text-sm"
                        >
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

export { FilterSelect };
export type { FilterSelectOption, FilterSelectProps };
