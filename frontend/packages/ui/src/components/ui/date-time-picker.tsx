'use client';

import * as React from 'react';
import { CalendarIcon } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@repo/ui/components/ui/button';
import { Calendar } from '@repo/ui/components/ui/calendar';
import { Input } from '@repo/ui/components/ui/input';
import { Label } from '@repo/ui/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@repo/ui/components/ui/popover';

function pad(value: number) {
    return String(value).padStart(2, '0');
}

function toTimeInputValue(date: Date) {
    return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function combineDateAndTime(day: Date, hours: number, minutes: number) {
    const next = new Date(day);
    next.setHours(hours, minutes, 0, 0);
    return next;
}

type DateTimePickerProps = {
    id?: string;
    value?: Date;
    onChange?: (value: Date | undefined) => void;
    onBlur?: () => void;
    placeholder?: string;
    timeLabel?: string;
    formatValue?: (value: Date) => string;
    disabled?: boolean;
    className?: string;
    'aria-invalid'?: boolean;
};

function DateTimePicker({
    id,
    value,
    onChange,
    onBlur,
    placeholder = 'Pick a date',
    timeLabel = 'Time',
    formatValue,
    disabled,
    className,
    'aria-invalid': ariaInvalid,
}: DateTimePickerProps) {
    const [open, setOpen] = React.useState(false);

    const label = value
        ? (formatValue?.(value) ??
          value.toLocaleString(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short',
          }))
        : null;

    const timeValue = value ? toTimeInputValue(value) : '10:00';

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                disabled={disabled}
                render={
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        disabled={disabled}
                        data-empty={!value}
                        aria-invalid={ariaInvalid}
                        onBlur={onBlur}
                        className={cn(
                            'border-sidebar-border h-auto w-full justify-start gap-2 rounded-xl px-4 py-4 text-left text-base font-normal',
                            'data-[empty=true]:text-muted-foreground',
                            className,
                        )}
                    />
                }
            >
                <CalendarIcon className="text-muted-foreground size-4 shrink-0" aria-hidden />
                <span className="truncate">{label ?? placeholder}</span>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto gap-0 p-0">
                <Calendar
                    mode="single"
                    selected={value}
                    onSelect={(day) => {
                        if (!day) {
                            onChange?.(undefined);
                            return;
                        }

                        const hours = value?.getHours() ?? 10;
                        const minutes = value?.getMinutes() ?? 0;
                        onChange?.(combineDateAndTime(day, hours, minutes));
                    }}
                />
                <div className="border-sidebar-border flex flex-col gap-2 border-t p-3">
                    <Label htmlFor={id ? `${id}-time` : undefined}>{timeLabel}</Label>
                    <Input
                        id={id ? `${id}-time` : undefined}
                        type="time"
                        value={timeValue}
                        step={60}
                        className="bg-background appearance-none py-2.5 [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
                        onChange={(event) => {
                            const [hoursText, minutesText] = event.target.value.split(':');
                            const hours = Number(hoursText);
                            const minutes = Number(minutesText);
                            if (Number.isNaN(hours) || Number.isNaN(minutes)) {
                                return;
                            }

                            const base = value ?? new Date();
                            onChange?.(combineDateAndTime(base, hours, minutes));
                        }}
                    />
                </div>
            </PopoverContent>
        </Popover>
    );
}

export { DateTimePicker };
export type { DateTimePickerProps };
