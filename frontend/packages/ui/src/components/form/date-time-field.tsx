'use client';

import { Field, FieldError, FieldLabel } from '@repo/ui/components/ui/field';
import { DateTimePicker } from '@repo/ui/components/ui/date-time-picker';
import { useField } from './use-field';

type DateTimeFieldProps = {
    label: React.ReactNode;
    id?: string;
    className?: string;
    placeholder?: string;
    timeLabel?: string;
    formatValue?: (value: Date) => string;
    disabled?: boolean;
};

function DateTimeField({
    label,
    id,
    className,
    placeholder,
    timeLabel,
    formatValue,
    disabled,
}: DateTimeFieldProps) {
    const { field, isInvalid, errors, inputId } = useField<string>({ id });
    const parsed = field.state.value ? new Date(field.state.value) : undefined;
    const value = parsed && !Number.isNaN(parsed.getTime()) ? parsed : undefined;

    return (
        <Field data-invalid={isInvalid || undefined} className={className}>
            <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
            <DateTimePicker
                id={inputId}
                value={value}
                placeholder={placeholder}
                timeLabel={timeLabel}
                formatValue={formatValue}
                disabled={disabled}
                aria-invalid={isInvalid}
                onBlur={field.handleBlur}
                onChange={(next) => {
                    field.handleChange(next ? next.toISOString() : '');
                }}
            />
            {isInvalid && <FieldError errors={errors} />}
        </Field>
    );
}

export { DateTimeField };
