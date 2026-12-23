'use client';

import { Field, FieldError, FieldLabel } from '@repo/ui/components/ui/field';
import { Textarea } from '@repo/ui/components/ui/textarea';
import { useField } from './use-field';

type TextareaFieldProps = {
    label: React.ReactNode;
    id?: string;
    className?: string;
} & Omit<
    React.ComponentProps<typeof Textarea>,
    'id' | 'name' | 'value' | 'onBlur' | 'onChange' | 'aria-invalid'
>;

function TextareaField({ label, id, className, ...textareaProps }: TextareaFieldProps) {
    const { field, isInvalid, errors, inputId } = useField<string>({ id });

    return (
        <Field data-invalid={isInvalid || undefined} className={className}>
            <FieldLabel htmlFor={inputId}>{label}</FieldLabel>
            <Textarea
                id={inputId}
                name={field.name}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
                aria-invalid={isInvalid}
                {...textareaProps}
            />
            {isInvalid && <FieldError errors={errors} />}
        </Field>
    );
}

export { TextareaField };
