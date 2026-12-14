'use client';

import { Search } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type ChangeEvent, type ComponentProps } from 'react';
import { Input } from '@repo/ui/components/ui/input';
import { cn } from '@repo/ui/lib/utils';
import { usePathname, useRouter } from '@/i18n/navigation';

type SearchInputProps = Omit<ComponentProps<'input'>, 'type'> & {
    label: string;
    className?: string;
    inputClassName?: string;
};

function SearchInput({ label, className, inputClassName, ...props }: SearchInputProps) {
    return (
        <label className={cn('relative min-w-0 flex-1', className)}>
            <span className="sr-only">{label}</span>
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2" />
            <Input
                type="search"
                className={cn(
                    'border-sidebar-border text-neutral-light focus-visible:ring-primary/30 h-12 w-full rounded-xl border bg-white py-0 pr-4 pl-11 text-base outline-none focus-visible:ring-3',
                    inputClassName,
                )}
                {...props}
            />
        </label>
    );
}

type SearchInputDebouncedProps = Omit<SearchInputProps, 'defaultValue' | 'value' | 'onChange'> & {
    paramName?: string;
    delayMs?: number;
    defaultValue?: string;
};

function SearchInputDebounced(props: SearchInputDebouncedProps) {
    return (
        <Suspense fallback={<SearchInput {...props} defaultValue={props.defaultValue} />}>
            <SearchInputDebouncedInner {...props} />
        </Suspense>
    );
}

function SearchInputDebouncedInner({
    paramName = 'q',
    delayMs = 300,
    defaultValue = '',
    ...props
}: SearchInputDebouncedProps) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [value, setValue] = useState(defaultValue);

    useEffect(() => {
        const timeoutId = window.setTimeout(() => {
            const trimmed = value.trim();
            const current = (searchParams.get(paramName) ?? '').trim();
            if (trimmed === current) return;

            const params = new URLSearchParams(searchParams.toString());
            if (trimmed) {
                params.set(paramName, trimmed);
            } else {
                params.delete(paramName);
            }
            params.delete('page');

            const query = params.toString();
            router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
        }, delayMs);

        return () => window.clearTimeout(timeoutId);
    }, [value, delayMs, paramName, pathname, router, searchParams]);

    function handleChange(event: ChangeEvent<HTMLInputElement>) {
        setValue(event.currentTarget.value);
    }

    return (
        <SearchInput
            {...props}
            name={props.name ?? paramName}
            value={value}
            onChange={handleChange}
        />
    );
}

export { SearchInput, SearchInputDebounced };
export type { SearchInputDebouncedProps, SearchInputProps };
