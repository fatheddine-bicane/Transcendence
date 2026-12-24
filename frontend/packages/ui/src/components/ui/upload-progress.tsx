'use client';

import { cn } from 'cn';

type UploadProgressProps = {
    progress: number | null;
    label?: string;
    className?: string;
};

/**
 * Accessible linear progress bar for file uploads.
 */
function UploadProgress({ progress, label, className }: UploadProgressProps) {
    if (progress === null) return null;

    const clamped = Math.max(0, Math.min(100, Math.round(progress)));

    return (
        <div className={cn('w-full space-y-1', className)}>
            <div className="text-muted-foreground flex items-center justify-between text-xs font-medium">
                <span className="truncate">{label ?? 'Uploading…'}</span>
                <span className="tabular-nums">{clamped}%</span>
            </div>
            <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={clamped}
                aria-label={label ?? 'Upload progress'}
                className="bg-muted h-1.5 w-full overflow-hidden rounded-full"
            >
                <div
                    className="bg-primary h-full rounded-full transition-[width] duration-150 ease-out"
                    style={{ width: `${clamped}%` }}
                />
            </div>
        </div>
    );
}

export { UploadProgress };
