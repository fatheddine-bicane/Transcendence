import * as React from 'react';
import { cn } from 'cn';

type TextareaProps = React.ComponentProps<'textarea'>;

function Textarea({ className, ...props }: TextareaProps) {
    return (
        <textarea
            data-slot="textarea"
            className={cn(
                'bg-accent text-input placeholder:text-popover-foreground/70 focus-visible:ring-primary-light/30 aria-invalid:ring-destructive/20 min-h-24 w-full min-w-0 rounded-xl px-4 py-4 text-base transition-colors outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-3',
                className,
            )}
            {...props}
        />
    );
}

export { Textarea };
