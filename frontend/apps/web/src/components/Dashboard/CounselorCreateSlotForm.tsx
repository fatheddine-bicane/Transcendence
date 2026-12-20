'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import { CalendarPlus } from 'lucide-react';
import { AppForm, useAppForm } from '@repo/ui/components/form';
import { FieldGroup } from '@repo/ui/components/ui/field';
import { getClientErrorMessage } from '@/trpc/get-client-error-message';
import { useTRPC } from '@/trpc/client';
import {
    MIN_DURATION_MS,
    useCreateSlotSchema,
    type CreateSlotPayload,
} from '@/validation/create-slot';

const DEFAULT_LEAD_MS = 60 * 60 * 1000;

function defaultEndIso(startIso: string) {
    const start = new Date(startIso);
    if (Number.isNaN(start.getTime())) {
        return new Date(Date.now() + DEFAULT_LEAD_MS + MIN_DURATION_MS).toISOString();
    }
    return new Date(start.getTime() + MIN_DURATION_MS).toISOString();
}

function createDefaultValues(): CreateSlotPayload {
    const startTime = new Date(Date.now() + DEFAULT_LEAD_MS).toISOString();
    return {
        startTime,
        endTime: defaultEndIso(startTime),
    };
}

type CounselorCreateSlotFormProps = {
    startId?: string;
    endId?: string;
};

function CounselorCreateSlotForm({
    startId = 'slot-start',
    endId = 'slot-end',
}: CounselorCreateSlotFormProps) {
    const t = useTranslations('availabilityPage');
    const format = useFormatter();
    const formSchema = useCreateSlotSchema();
    const trpc = useTRPC();
    const queryClient = useQueryClient();
    const [defaultValues] = useState(createDefaultValues);

    const createMutation = useMutation(trpc.slots.create.mutationOptions());

    const formatValue = (value: Date) =>
        format.dateTime(value, {
            dateStyle: 'medium',
            timeStyle: 'short',
        });

    const form = useAppForm({
        defaultValues,
        validators: {
            onSubmit: formSchema,
            onSubmitAsync: async ({ value }) => {
                try {
                    await createMutation.mutateAsync({
                        startTime: value.startTime,
                        endTime: value.endTime,
                    });
                    return null;
                } catch (error) {
                    return {
                        form: getClientErrorMessage(error, t('errors.createFailed')),
                    };
                }
            },
        },
        onSubmit: async ({ formApi }) => {
            await queryClient.invalidateQueries(trpc.slots.mine.queryFilter());
            formApi.reset(createDefaultValues());
        },
    });

    return (
        <AppForm form={form} className="flex flex-col gap-4">
            <form.FormSubmitError />

            <FieldGroup className="grid gap-4 sm:grid-cols-2">
                <form.AppField
                    name="startTime"
                    listeners={{
                        onChange: ({ value }) => {
                            form.setFieldValue('endTime', defaultEndIso(value));
                        },
                    }}
                >
                    {(field) => (
                        <field.DateTimeField
                            id={startId}
                            label={t('startLabel')}
                            placeholder={t('pickDateTime')}
                            timeLabel={t('timeLabel')}
                            formatValue={formatValue}
                        />
                    )}
                </form.AppField>

                <form.AppField name="endTime">
                    {(field) => (
                        <field.DateTimeField
                            id={endId}
                            label={t('endLabel')}
                            placeholder={t('pickDateTime')}
                            timeLabel={t('timeLabel')}
                            formatValue={formatValue}
                        />
                    )}
                </form.AppField>
            </FieldGroup>

            <div>
                <form.SubmitButton submittingLabel={t('creating')}>
                    <CalendarPlus className="size-4" aria-hidden />
                    {t('createCta')}
                </form.SubmitButton>
            </div>
        </AppForm>
    );
}

export { CounselorCreateSlotForm };
